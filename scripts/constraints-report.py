#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تقرير القيود الناقصة: جداول من غير مفتاح أساسي، وأعمدة بتشاور على جداول تانية من غير قيد، وجداول من غير أي قيد فريد."""
import subprocess
import sys

URI = open('/tmp/test_uri.txt').read().strip()

NO_PK = """
select c.relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'p')
order by 1
"""

NO_UNIQUE = """
select c.relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype in ('p', 'u'))
  and not exists (select 1 from pg_index i where i.indrelid = c.oid and i.indisunique)
order by 1
"""

FK_CANDIDATES = """
select c.relname as tbl, a.attname as col
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
where n.nspname = 'public' and c.relkind = 'r'
  and a.attname in ('member_id', 'camp_id', 'year_id', 'book_id', 'fee_id', 'group_id', 'role_id', 'user_id', 'event_id')
  and not exists (
    select 1 from pg_constraint k
    where k.conrelid = c.oid and k.contype = 'f' and a.attname = any (
      select attname from pg_attribute where attrelid = c.oid and attnum = any (k.conkey)))
order by 1, 2
"""

TABLES = "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'"
FKS = "select count(*) from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and k.contype='f'"


def q(sql):
    r = subprocess.run(['psql', URI, '-At', '-F', '|', '-c', sql], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stderr[:300])
    return [ln for ln in (r.stdout or '').strip().split('\n') if ln.strip()]


def main():
    tables = q(TABLES)[0]
    fks = q(FKS)[0]
    no_pk = q(NO_PK)
    no_uq = q(NO_UNIQUE)
    cand = q(FK_CANDIDATES)

    lines = ['# تقرير القيود الناقصة في قاعدة الاختبار', '',
             '- الجداول: %s · قيود المفاتيح الخارجية الموجودة: %s' % (tables, fks),
             '- جداول من غير مفتاح أساسي: %d' % len(no_pk),
             '- جداول من غير أي قيد فريد: %d' % len(no_uq),
             '- أعمدة بتشاور على جداول تانية من غير قيد: %d' % len(cand), '']
    if no_pk:
        lines += ['## جداول من غير مفتاح أساسي', ''] + ['- %s' % t for t in no_pk] + ['']
    if no_uq:
        lines += ['## جداول من غير قيد فريد', ''] + ['- %s' % t for t in no_uq] + ['']
    if cand:
        lines += ['## أعمدة من غير قيد مفتاح خارجي', '', '| الجدول | العمود |', '|---|---|']
        lines += ['| %s | %s |' % tuple(x.split('|')) for x in cand]
        lines.append('')
    md = '\n'.join(lines)
    with open('/home/sandbox/proto/docs/CONSTRAINTS.md', 'w', encoding='utf-8') as f:
        f.write(md)
    print(md)
    return 0


if __name__ == '__main__':
    sys.exit(main())
