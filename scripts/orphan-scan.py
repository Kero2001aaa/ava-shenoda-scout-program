#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص اليتامى لكل عمود بيشاور على جدول تاني (قرار D-17، خطوة ١).

لكل عمود: عدد الصفوف اللي فيها قيمة، وعدد القيم اللي مش موجودة في الجدول الهدف.
مفيش أي تعديل على البيانات هنا — قراءة بس.
"""
import json
import subprocess
import sys

URI = open('/tmp/test_uri.txt').read().strip()

# (جدول، عمود، جدول هدف، عمود هدف)
MAP = [
    ('act_audience', 'group_id', None, None),
    ('act_reg', 'member_id', 'members', 'id'),
    ('audit', 'member_id', 'members', 'id'),
    ('badge_att', 'member_id', 'members', 'id'),
    ('badge_raw', 'member_id', 'members', 'id'),
    ('lk_fee_option', 'fee_id', 'lk_fee', 'id'),
    ('members', 'group_id', None, None),
    ('rel_attendance', 'member_id', 'members', 'id'),
    ('rel_camp', 'year_id', 'lk_year', 'id'),
    ('rel_camp_reg', 'camp_id', 'rel_camp', 'id'),
    ('rel_camp_reg', 'member_id', 'members', 'id'),
    ('rel_custody', 'member_id', 'members', 'id'),
    ('rel_fee_pay', 'member_id', 'members', 'id'),
    ('rel_member_fee', 'fee_id', 'lk_fee', 'id'),
    ('rel_member_fee', 'member_id', 'members', 'id'),
    ('rel_payment', 'camp_id', 'rel_camp', 'id'),
    ('rel_payment', 'member_id', 'members', 'id'),
    ('rel_payment', 'year_id', 'lk_year', 'id'),
    ('rel_position', 'member_id', 'members', 'id'),
    ('users', 'role_id', 'lk_role', 'id'),
]


def q(sql):
    r = subprocess.run(['psql', URI, '-At', '-F', '|', '-c', sql], capture_output=True, text=True)
    if r.returncode != 0:
        return None, (r.stderr or '').strip().split('\n')[0]
    return (r.stdout or '').strip(), None


def main():
    rows = []
    for tbl, col, ttbl, tcol in MAP:
        if ttbl is None:
            n, err = q('select count(*) from public."%s" where "%s" is not null' % (tbl, col))
            rows.append({'table': tbl, 'column': col, 'target': '', 'filled': n if n else '?',
                         'orphans': '—', 'note': 'مفيش جدول هدف' + ('' if n in ('0', None) else ' · فيه قيم')})
            continue
        sql = ('select count(*) filter (where t."{c}" is not null), '
               'count(*) filter (where t."{c}" is not null and not exists '
               '(select 1 from public."{tt}" x where x."{tc}"::text = t."{c}"::text)) '
               'from public."{t}" t').format(c=col, t=tbl, tt=ttbl, tc=tcol)
        out, err = q(sql)
        if err:
            rows.append({'table': tbl, 'column': col, 'target': '%s.%s' % (ttbl, tcol),
                         'filled': '?', 'orphans': '?', 'note': err[:80]})
            continue
        filled, orphans = out.split('|')
        rows.append({'table': tbl, 'column': col, 'target': '%s.%s' % (ttbl, tcol),
                     'filled': filled, 'orphans': orphans, 'note': ''})

    total_orph = sum(int(r['orphans']) for r in rows if r['orphans'].isdigit())
    lines = ['# فحص اليتامى قبل أي مفتاح خارجي (D-17 · خطوة ١)', '',
             'قراءة بس — مفيش أي تعديل. كل عمود: عدد الصفوف اللي فيها قيمة، وعدد القيم اللي مش موجودة في الجدول الهدف.', '',
             '| الجدول | العمود | الهدف | صفوف فيها قيمة | يتامى | ملاحظة |', '|---|---|---|---|---|---|']
    for r in rows:
        lines.append('| %s | %s | %s | %s | %s | %s |' % (r['table'], r['column'], r['target'] or '—',
                                                          r['filled'], r['orphans'], r['note']))
    lines += ['', '**إجمالي الصفوف اليتيمة: %d**' % total_orph, '']
    md = '\n'.join(lines)
    with open('/home/sandbox/proto/docs/ORPHANS.md', 'w', encoding='utf-8') as f:
        f.write(md)
    print(md)
    with open('/tmp/orphans.json', 'w', encoding='utf-8') as f:
        json.dump({'rows': rows, 'total_orphans': total_orph}, f, ensure_ascii=False, indent=1)
    return 0


if __name__ == '__main__':
    sys.exit(main())
