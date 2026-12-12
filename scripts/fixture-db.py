#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قاعدة عرض وهمية — كل اللي فيها مصطنع، بتتستخدم لإثبات بصري نضيف.

بتنشئ قاعدة scout_fixture من نفس المخطط، وبتحمّل فيها ٨ أفراد وهميين
(أسماء «فرد تجريبي …» وأرقام قيد ٩٠١+)، رسوم برنامج، ورسوم معسكر مختلطة،
عشان الشاشة تتفحص بأرقام كلها مصطنعة — مفيش أي رقم من البيانات الحقيقية.

  python3 scripts/fixture-db.py up       # ينشئ/يعيد بناء قاعدة العرض
  python3 scripts/fixture-db.py uri      # يطبع الـURI
"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA = os.path.join(ROOT, "docs", "schema-live.sql")
DB = "scout_fixture"
URI_FILE = "/tmp/test_uri_fixture.txt"
PGDATA = "/tmp/pgdata_local"



def seed_sql():
    sectors = ['كشافة', 'زهرات', 'أشبال']
    stages = ['اولي اعدادي', 'ثانية اعدادي', 'سادسة ابتدائي']
    rows = []
    # ٨ أفراد بتفاصيل مقصودة (فلوس برنامج ومعسكر مختلطة)
    detail = [
        ('فرد تجريبي أول', 'كشافة', 'اولي اعدادي', 901, 400),
        ('فرد تجريبي ثاني', 'كشافة', 'ثانية اعدادي', 902, 250),
        ('فرد تجريبي ثالث', 'زهرات', 'سادسة ابتدائي', 903, 0),
        ('فرد تجريبي رابع', 'زهرات', 'خامسة ابتدائي', 904, 550),
        ('فرد تجريبي خامس', 'أشبال', 'رابعة ابتدائي', 905, 150),
        ('فرد تجريبي سادس', 'أشبال', 'ثالثة ابتدائي', 906, 400),
        ('فرد تجريبي سابع', 'كشافة', 'ثالثة اعدادي', 907, 0),
        ('فرد تجريبي ثامن', 'زهرات', 'اولي اعدادي', 908, 300),
    ]
    for i, (name, sec, st, roster, paid) in enumerate(detail):
        rows.append(" (%d, '%s|%d', '%s', '%s', '%s', %d, 'نشط', %d, 400, 0, '0100000%04d', '', '')" % (
            9001 + i, sec, roster, name, sec, st, roster, paid, roster))
    # باقي الأفراد عشان ترقيم الصفحات يبقى حقيقي (٧٢ فرد إجمالًا)
    for i in range(9009, 9073):
        rows.append(" (%d, '%s|%d', 'فرد تجريبي %d', '%s', '%s', %d, 'نشط', 0, 400, 400, '0100000%04d', '', '')" % (
            i, sectors[i % 3], 900 + (i - 9000), i - 9000, sectors[i % 3], stages[i % 3], 900 + (i - 9000), i))
    members_sql = "insert into members (id, k, name, sector, stage, roster_no, status, sheet_paid, req, left_amt, phone1, nid, birth) values\n" + ",\n".join(rows) + ";"
    return """
\\set ON_ERROR_STOP on
begin;
truncate table members, lk_fee, lk_fee_option, rel_member_fee, rel_camp, rel_camp_reg, rel_payment cascade;
insert into lk_fee (id, name, kind, price, active) values (1, 'اشتراك تجريبي', 'fixed', 400, true);
""" + members_sql + """
insert into rel_member_fee (id, member_id, fee_id, option_id, exempt)
select id - 8999, id, 1, null, false from members where id between 9001 and 9072;
insert into rel_camp (id, kid, name, price) values
 (1, 'camp-demo',  'معسكر تجريبي',   150),
 (2, 'camp-demo2', 'معسكر تجريبي ٢', 300);
insert into rel_camp_reg (id, camp_id, member_id, amount) values
 (1, 1, 9001, 150),
 (2, 1, 9004, 150),
 (3, 2, 9007, 300),
 (4, 2, 9002, 300);
commit;
"""


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "up"
    import pgserver
    srv = pgserver.get_server(PGDATA, cleanup_mode=None)
    base = srv.get_uri()
    if cmd == "uri":
        print(open(URI_FILE, encoding="utf-8").read().strip())
        return 0
    r = subprocess.run(["psql", base, "-tAc", "select 1 from pg_database where datname='%s'" % DB],
                       capture_output=True, text=True)
    if (r.stdout or "").strip() == "1":
        subprocess.run(["psql", base, "-q", "-c", "drop database %s" % DB], capture_output=True, text=True)
    subprocess.run(["psql", base, "-q", "-c", "create database %s" % DB], check=True, capture_output=True)
    uri = base.replace("/postgres?", "/%s?" % DB)
    r = subprocess.run(["psql", uri, "-q", "-f", SCHEMA], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("فشل المخطط: %s" % (r.stderr or r.stdout)[-800:])
    r = subprocess.run(["psql", uri, "-q"], input=seed_sql(), capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("فشل البيانات الوهمية: %s" % (r.stderr or r.stdout)[-800:])
    with open(URI_FILE, "w", encoding="utf-8") as f:
        f.write(uri + "\n")
    print(uri)
    return 0


if __name__ == "__main__":
    sys.exit(main())
