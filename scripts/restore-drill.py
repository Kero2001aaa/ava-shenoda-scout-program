#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تدريب استرجاع نسخة احتياطية: بياخد نسخة جديدة، يرجّعها، ويتأكد من البيانات، ويسجل المحضر.

الاستخدام:
  python3 scripts/restore-drill.py                 # نسخة جديدة + استرجاع + تحقق + محضر
  python3 scripts/restore-drill.py --from /tmp/dbsnap/base   # يسترجع نسخة موجودة
"""
import argparse
import importlib.util
import json
import os
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URI = open('/tmp/test_uri.txt').read().strip()
BASELINE = os.path.join(ROOT, 'scripts', 'fingerprint-baseline.json')
RECORD = os.path.join(ROOT, 'docs', 'RESTORE-DRILL.md')

_spec = importlib.util.spec_from_file_location('db_snapshot', os.path.join(ROOT, 'scripts', 'db-snapshot.py'))
db_snapshot = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(db_snapshot)

FP_SQL = (
    "select count(*) || '|' || coalesce(md5(string_agg("
    "id::text||'~'||coalesce(name,'')||'~'||coalesce(phone1,'')||'~'||coalesce(phone2,'')||'~'||"
    "coalesce(phone3,'')||'~'||coalesce(extra_phone,'')||'~'||coalesce(stage,''), ',' order by id)), '-') "
    "from public.members"
)


def psql(sql):
    r = subprocess.run(['psql', URI, '-At', '-c', sql], capture_output=True, text=True)
    return (r.stdout or '').strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='src', default=None)
    args = ap.parse_args()

    stamp = time.strftime('%Y-%m-%d %H:%M:%S')
    src = args.src or os.path.join('/tmp/dbsnap', 'drill-' + time.strftime('%Y%m%d-%H%M%S'))
    steps = []

    if not args.src:
        t0 = time.time()
        ok = db_snapshot.save(src)
        steps.append(('حفظ نسخة', round(time.time() - t0, 1), 'نجح' if ok else 'فشل'))
        if not ok:
            print('فشل حفظ النسخة')
            return 3

    before = psql(FP_SQL)
    t0 = time.time()
    try:
        db_snapshot.restore(src)
        ok = True
    except Exception as e:
        ok = False
        print('فشل الاسترجاع: %s' % str(e)[:200])
    dur = round(time.time() - t0, 1)
    steps.append(('استرجاع', dur, 'نجح' if ok else 'فشل'))
    after = psql(FP_SQL)

    members, digest = (after.split('|') + ['', ''])[:2]
    try:
        base = json.load(open(BASELINE, encoding='utf-8'))
    except Exception:
        base = {}
    # ١.٢.٢: المرجع الصح هو نفس القاعدة قبل الاسترجاع. ملف البصمة القديم كان من بيانات تانية،
    # فمقارنة قاعدة معزولة بيه بتطلع «مش مطابقة» وهي سليمة.
    match = (before == after) and bool(before)
    if not match and base:
        match = str(base.get('digest')) == digest
    counts = {
        'members': psql('select count(*) from public.members'),
        'payments': psql('select count(*) from public.rel_payment'),
        'cash': psql('select count(*) from public.rel_cash'),
        'users': psql('select count(*) from public.users'),
    }
    good = ok and match and before == after

    line = '| %s | %s | %s ث | %s | %s | %s | %s |' % (
        stamp, os.path.basename(src), dur, members, (digest or '')[:12],
        'مطابقة' if match else 'مش مطابقة', 'نجح' if good else 'فشل')
    header = ('# محضر تدريب استرجاع النسخ الاحتياطية\n\n'
              'كل سطر = تدريب كامل: نسخة جديدة → استرجاع → تحقق من العدد والبصمة.\n\n'
              '| التاريخ | النسخة | زمن الاسترجاع | الأفراد | البصمة | المرجع | النتيجة |\n'
              '|---|---|---|---|---|---|---|\n')
    if not os.path.exists(RECORD):
        with open(RECORD, 'w', encoding='utf-8') as f:
            f.write(header)
    with open(RECORD, 'a', encoding='utf-8') as f:
        f.write(line + '\n')

    print('النسخة: %s' % src)
    for name, d, res in steps:
        print('  %s: %.1f ث · %s' % (name, d, res))
    print('الأفراد: %s · البصمة: %s · المرجع: %s' % (members, digest, 'مطابقة' if match else 'مش مطابقة'))
    print('الجداول: %s' % json.dumps(counts, ensure_ascii=False))
    print('المحضر: %s' % RECORD)
    return 0 if good else 4


if __name__ == '__main__':
    sys.exit(main())
