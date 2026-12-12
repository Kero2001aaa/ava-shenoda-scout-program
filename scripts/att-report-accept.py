#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٤.٢.٢: تقرير الحضور — أرقام التقرير مطابقة لحساب مستقل من SQL.
  python3 scripts/att-report-accept.py [--keep]
"""
import json, os, subprocess, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = open("/tmp/tok_master_fx.txt").read().strip()
KEEP = "--keep" in sys.argv
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def get(path):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + TOK)
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


M1, M2 = 9901, 9902
MEM = [x for x in psql("select name from members where sector='كشافة' order by id limit 4").split("\n") if x]
psql("delete from rel_attendance where meeting_id in (%d,%d)" % (M1, M2))
psql("delete from lk_meeting where id in (%d,%d)" % (M1, M2))
psql("insert into lk_meeting(id,name,meeting_date,created_by) values (%d,'اجتماع فحص أ','2026-12-01','test'),(%d,'اجتماع فحص ب','2026-12-08','test')" % (M1, M2))
rows = []
i = 0
for mid, dt, nm in ((M1, "2026-12-01", "اجتماع فحص أ"), (M2, "2026-12-08", "اجتماع فحص ب")):
    for j, name in enumerate(MEM):
        i += 1
        st = "present" if j < 2 else "absent"
        rows.append("(%d,%d,'%s','%s','كشافة','%s','test')" % (9100 + i, mid, dt, name, st))
psql("insert into rel_attendance(id,meeting_id,meeting_date,name,sector,status,recorded_by) values " + ",".join(rows))
tot_db = int(psql("select count(*) from rel_attendance where meeting_id in (%d,%d)" % (M1, M2)))
pres_db = int(psql("select count(*) from rel_attendance where meeting_id in (%d,%d) and status='present'" % (M1, M2)))
chk("بيانات الحضور اتزرعت", tot_db == len(rows) and pres_db == 4, (tot_db, pres_db))

st, d = get("/api/att/report?sector=%D8%B4%D8%B7" if False else "/api/att/report")
chk("التقرير بيرجع 200", st == 200, st)
t = d.get("totals") or {}
chk("عدد الاجتماعات في التقرير = القاعدة", int(t.get("meetings") or -1) == int(psql("select count(distinct meeting_date) from rel_attendance")), (t.get("meetings"), psql("select count(distinct meeting_date) from rel_attendance")))
chk("عدد التسجيلات مطابق", int(t.get("total") or -1) == int(psql("select count(*) from rel_attendance")), (t.get("total"), psql("select count(*) from rel_attendance")))
chk("عدد الحضور مطابق", int(t.get("present") or -1) == int(psql("select count(*) from rel_attendance where status='present'")), (t.get("present"), psql("select count(*) from rel_attendance where status='present'")))
chk("عدد الغياب مطابق", int(t.get("absent") or -1) == int(psql("select count(*) from rel_attendance where status<>'present'")), t.get("absent"))
exp_rate = round(pres_db * 100.0 / tot_db) if tot_db else 0
chk("النسبة مطابقة للحساب", int(t.get("rate") or -1) == exp_rate, (exp_rate, t.get("rate")))

sec = [x for x in (d.get("sectors") or []) if x.get("sector") == "كشافة"]
chk("التقرير فيه قطاع كشافة", bool(sec), [x.get("sector") for x in (d.get("sectors") or [])][:4])
if sec:
    chk("نسبة القطاع مطابقة", int(sec[0].get("rate") or -1) == exp_rate, (exp_rate, sec[0].get("rate")))
chk("الأكتر غياب في التقرير", len(d.get("absentees") or []) >= 1, len(d.get("absentees") or []))

st2, d2 = get("/api/att/report?from=2026-12-05&to=2026-12-31")
t2 = d2.get("totals") or {}
n2 = int(psql("select count(*) from rel_attendance where meeting_date >= '2026-12-05' and meeting_date <= '2026-12-31'") or 0)
chk("فلتر المدة بيقلل الأرقام صح", int(t2.get("total") or -1) == n2 and n2 < tot_db, (t2.get("total"), n2, tot_db))
st3, d3 = get("/api/att/report?sector=%D9%85%D9%81%D9%8A%D8%B4")
chk("قطاع مفيش فيه بيانات بيرجع أصفار", int((d3.get("totals") or {}).get("total") or 0) == 0, (d3.get("totals") or {}).get("total"))

ui = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
chk("الشاشة فيها كارت تقرير الحضور", "تقرير الحضور" in ui and "/api/att/report" in ui, "")
chk("الكارت بيعرض نسبة الحضور والغياب", "نسبة الحضور" in ui and "غياب" in ui, "")

if not KEEP:
    psql("delete from rel_attendance where meeting_id in (%d,%d)" % (M1, M2))
    psql("delete from lk_meeting where id in (%d,%d)" % (M1, M2))
    chk("التنظيف شال بيانات الفحص", psql("select count(*) from rel_attendance where meeting_id in (%d,%d)" % (M1, M2)) == "0", "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
