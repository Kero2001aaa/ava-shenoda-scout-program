#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""إعادة بناء قاعدة الاختبار من الصفر: مخطط حالي + بيانات النسخة المحفوظة، والتحقق من البصمة.

الخطوات:
  1. يطلّع المخطط الحالي من القاعدة نفسها إلى docs/schema-live.sql (مرجع دائم).
  2. يمسح schema public ويعيد بناءه من الملف.
  3. يرجع البيانات من مجلد النسخة المحفوظة (‎_restore.sql).
  4. يتأكد إن عدد الأفراد والبصمة مطابقين للمرجع.

الاستخدام:
  python3 scripts/rebuild-test-db.py --snapshot /tmp/dbsnap/base
  python3 scripts/rebuild-test-db.py --snapshot /tmp/dbsnap/base --ddl-only
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URI = open('/tmp/test_uri.txt').read().strip()
BASELINE = os.path.join(ROOT, 'scripts', 'fingerprint-baseline.json')
DDL_PATH = os.path.join(ROOT, 'docs', 'schema-live.sql')

COLS_SQL = """
select c.relname, a.attname, format_type(a.atttypid, a.atttypmod) as typ, a.attnotnull,
       pg_get_expr(d.adbin, d.adrelid) as def
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname, a.attnum
"""

CON_SQL = """
select c.relname, k.contype, pg_get_constraintdef(k.oid)
from pg_constraint k
join pg_class c on c.oid = k.conrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and k.contype in ('p', 'u', 'f')
order by c.relname, k.contype
"""

IDX_SQL = """
select tablename, indexdef from pg_indexes
where schemaname = 'public' and indexdef not like '% UNIQUE %'
order by tablename, indexname
"""

FP_SQL = (
    "select count(*) || '|' || coalesce(md5(string_agg("
    "id::text||'~'||coalesce(name,'')||'~'||coalesce(phone1,'')||'~'||coalesce(phone2,'')||'~'||"
    "coalesce(phone3,'')||'~'||coalesce(extra_phone,'')||'~'||coalesce(stage,''), ',' order by id)), '-') "
    "from public.members"
)


def psql(sql, uri=URI):
    r = subprocess.run(['psql', uri, '-At', '-F', '\t', '-c', sql], capture_output=True, text=True)
    return r.stdout, r.stderr


def build_ddl():
    out, err = psql(COLS_SQL)
    if err.strip():
        raise SystemExit('مش قادر أقرا المخطط: %s' % err.strip()[:300])
    tables = {}
    order = []
    for line in out.strip().split('\n'):
        if not line.strip():
            continue
        rel, att, typ, notnull, default = (line.split('\t') + [''] * 5)[:5]
        if rel not in tables:
            tables[rel] = []
            order.append(rel)
        col = '  "%s" %s' % (att, typ)
        if default:
            col += ' default ' + default
        if notnull == 't':
            col += ' not null'
        tables[rel].append(col)

    cons, err = psql(CON_SQL)
    by_table = {}
    for line in cons.strip().split('\n'):
        if not line.strip():
            continue
        rel, kind, defn = (line.split('\t') + [''] * 3)[:3]
        by_table.setdefault(rel, []).append(defn)

    idx, _ = psql(IDX_SQL)
    idx_by = {}
    for line in idx.strip().split('\n'):
        if not line.strip():
            continue
        rel, defn = (line.split('\t') + [''] * 2)[:2]
        idx_by.setdefault(rel, []).append(defn)

    parts = ['-- مخطط قاعدة الاختبار كما هو في القاعدة (متولّد آليًا — متعدلش بإيدك)', '-- regenerate: python3 scripts/rebuild-test-db.py --ddl-only', '']
    seqs = set()
    body = []
    for rel in order:
        body.append('create table public."%s" (' % rel)
        body.append(',\n'.join(tables[rel]))
        body.append(');')
    ddl_text = '\n'.join(body)
    for m in re.finditer(r"nextval\('([^']+)'::regclass\)", ddl_text):
        seqs.add(m.group(1))
    for s in sorted(seqs):
        name = s.split('.')[-1]
        parts.append('create sequence if not exists public."%s";' % name)
    parts.append('')
    parts.append(ddl_text)
    parts.append('')
    for rel in order:
        for defn in by_table.get(rel, []):
            parts.append('alter table public."%s" add %s;' % (rel, defn))
    parts.append('')
    for rel in order:
        for defn in idx_by.get(rel, []):
            parts.append(defn + ';')
    return '\n'.join(parts) + '\n', len(order)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--snapshot', default='/tmp/dbsnap/base')
    ap.add_argument('--ddl-only', action='store_true')
    args = ap.parse_args()

    ddl, n = build_ddl()
    with open(DDL_PATH, 'w', encoding='utf-8') as f:
        f.write(ddl)
    print('المخطط اتولد: %d جدول · %d بايت → %s' % (n, len(ddl), DDL_PATH))
    if n < 40:
        print('وقفت: عدد الجداول أقل من المتوقع (%d)' % n)
        return 3
    if args.ddl_only:
        return 0

    restore = os.path.join(args.snapshot, '_restore.sql')
    if not os.path.exists(restore):
        print('مفيش ملف استرجاع في %s' % args.snapshot)
        return 3

    r = subprocess.run(['psql', URI, '-q', '-c', 'drop schema public cascade; create schema public;'],
                       capture_output=True, text=True)
    # NOTICE مش خطأ: postgres بيقول عليها في stderr لما بيمسح كاسكيد
    errs = [ln for ln in (r.stderr or '').split('\n')
            if ln.strip() and not ln.startswith('NOTICE') and not ln.startswith('DETAIL')
            and not ln.startswith('drop cascades') and not ln.strip().startswith('drop cascades')]
    if r.returncode != 0 or errs:
        print('فشل مسح المخطط: %s' % (' | '.join(errs)[:300] or r.stderr[:300]))
        return 3
    print('المخطط القديم اتمسح')

    r = subprocess.run(['psql', URI, '-q', '-f', DDL_PATH], capture_output=True, text=True)
    if r.returncode != 0:
        print('فشل بناء المخطط: %s' % (r.stderr or '')[:400])
        return 3
    print('المخطط اتبنى من جديد')

    r = subprocess.run(['psql', URI, '-q', '-f', restore], capture_output=True, text=True)
    if r.returncode != 0:
        print('فشل إرجاع البيانات: %s' % (r.stderr or '')[:400])
        return 3
    print('البيانات رجعت من النسخة المحفوظة')

    out, _ = psql(FP_SQL)
    count, digest = (out.strip().split('|') + ['', ''])[:2]
    print('النتيجة: %s عضو · %s' % (count, digest))
    try:
        base = json.load(open(BASELINE, encoding='utf-8'))
    except Exception:
        base = None
    if base:
        same = str(base.get('digest')) == digest
        print('المرجع: %s عضو · %s' % (base.get('members'), base.get('digest')))
        print('البصمة: %s' % ('مطابقة' if same else 'مش مطابقة'))
        if not same:
            return 4
    return 0


if __name__ == '__main__':
    sys.exit(main())
