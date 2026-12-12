#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص التكرار واليتامى (خطوة ٢.٢.٣): تكرار في الهوية والحسابات والدفعات والرسوم والحضور."""
import subprocess
import sys

URI = open('/tmp/test_uri.txt').read().strip()

CHECKS = [
    ('أفراد بنفس الرقم القومي', "select count(*) from (select nid from public.members where coalesce(nid,'') <> '' group by nid having count(*) > 1) x"),
    ('أفراد بنفس الاسم والقطاع والمرحلة', "select count(*) from (select name, sector, stage from public.members group by 1,2,3 having count(*) > 1) x"),
    ('حسابات بنفس اسم المستخدم', "select count(*) from (select username from public.users group by 1 having count(*) > 1) x"),
    ('إيصالات مكررة في الدفعات', "select count(*) from (select receipt from public.rel_payment where coalesce(receipt,'') <> '' group by 1 having count(*) > 1) x"),
    ('ربط مكرر فرد × رسم', "select count(*) from (select member_id, fee_id from public.rel_member_fee group by 1,2 having count(*) > 1) x"),
    ('حضور مكرر فرد × يوم', "select count(*) from (select member_id, meeting_date from public.rel_attendance group by 1,2 having count(*) > 1) x"),
    ('عهدة مكررة بنفس الرقم', "select count(*) from (select member_id, item from public.rel_custody group by 1,2 having count(*) > 1) x"),
    ('أفراد بلا رسوم مربوطة', "select count(*) from public.members m where not exists (select 1 from public.rel_member_fee f where f.member_id = m.id)"),
    ('أفراد بلا مرحلة', "select count(*) from public.members where coalesce(stage,'') = ''"),
    ('أفراد بلا قطاع', "select count(*) from public.members where coalesce(sector,'') = ''"),
    ('دفعات بلا فرد', "select count(*) from public.rel_payment p where p.member_id is not null and not exists (select 1 from public.members m where m.id = p.member_id)"),
    ('حركات خزنة بلا دفعة', "select count(*) from public.rel_cash where payment_id is null"),
]


def q(sql):
    r = subprocess.run(['psql', URI, '-At', '-c', sql], capture_output=True, text=True)
    if r.returncode != 0:
        return '?', (r.stderr or '').strip().split('\n')[0][:80]
    return (r.stdout or '').strip(), None


def main():
    rows = []
    for name, sql in CHECKS:
        val, err = q(sql)
        rows.append((name, val if not err else '?', err or ''))
    lines = ['# فحص التكرار واليتامى (٢.٢.٣)', '', '| الفحص | العدد | ملاحظة |', '|---|---|---|']
    for name, val, err in rows:
        lines.append('| %s | %s | %s |' % (name, val, err))
    md = '\n'.join(lines) + '\n'
    with open('/home/sandbox/proto/docs/DUPLICATES.md', 'w', encoding='utf-8') as f:
        f.write(md)
    print(md)
    return 0


if __name__ == '__main__':
    sys.exit(main())
