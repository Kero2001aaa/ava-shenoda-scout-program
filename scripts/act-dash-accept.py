#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٤.٥.٢: لوحة الأنشطة — الأرقام مطابقة لحساب مستقل من SQL.
  python3 scripts/act-dash-accept.py [--keep]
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


A1, A2 = 9901, 9902
M1 = int(psql("select id from members order by id limit 1") or 0)
M2 = int(psql("select id from members order by id offset 1 limit 1") or 0)
M3 = int(psql("select id from members order by id offset 2 limit 1") or 0)
psql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (%d,%d))" % (A1, A2))
psql("delete from act_reg where activity_id in (%d,%d)" % (A1, A2))
psql("delete from act_activity where id in (%d,%d)" % (A1, A2))
psql("insert into act_activity(id,name,kind,year_label,capacity,created_by) values (%d,'نشاط فحص أ','activity','2027',10,'test'),(%d,'نشاط فحص ب','activity','2027',5,'test')" % (A1, A2))
psql("update act_activity set closed_at = now() where id = %d" % A2)
psql("insert into act_reg(id,activity_id,member_id,amount_due,status) values (99011,%d,%d,100,'registered'),(99012,%d,%d,100,'registered'),(99013,%d,%d,100,'waitlist'),(99021,%d,%d,100,'registered')" % (A1, M1, A1, M2, A1, M3, A2, M1))
psql("insert into act_pay(id,reg_id,amount,ts,who,voided) values (990101,99011,60,now(),'test',false)")
psql("insert into act_pay(id,reg_id,amount,ts,who,voided) values (990102,99012,50,now(),'test',true)")

reg_db = int(psql("select count(*) from act_reg where activity_id=%d and coalesce(status,'registered') not in ('waitlist','cancelled')" % A1))
paid_db = int(psql("select coalesce(sum(p.amount),0) from act_pay p join act_reg r on r.id=p.reg_id where r.activity_id=%d and coalesce(p.voided::text,'0') in ('0','false')" % A1) or 0)
chk("بيانات الأنشطة اتزرعت", reg_db == 2 and paid_db == 60, (reg_db, paid_db))

st, d = get("/api/act/dashboard")
chk("اللوحة بترجع 200", st == 200, st)
acts = {a["id"]: a for a in (d.get("activities") or [])}
chk("الأنشطة الاتنين في اللوحة", A1 in acts and A2 in acts, list(acts)[:4])
a1 = acts.get(A1, {})
chk("المسجلين مطابقين (من غير قايمة الانتظار)", int(a1.get("registered") or -1) == reg_db, (reg_db, a1.get("registered")))
chk("قايمة الانتظار مطابقة", int(a1.get("waitlist") or -1) == 1, a1.get("waitlist"))
chk("المحصّل مطابق (الملغي مش محسوب)", int(a1.get("paid") or -1) == paid_db, (paid_db, a1.get("paid")))
chk("المتأخر مطابق", int(a1.get("due") or -1) == 140, a1.get("due"))
chk("نسبة الامتلاء محسوبة", int(a1.get("fill") or -1) == 20, a1.get("fill"))
chk("النشاط المقفول متعلّم مقفول", acts.get(A2, {}).get("closed") is True, acts.get(A2, {}).get("closed"))
t = d.get("totals") or {}
chk("عدد الأنشطة في الإجمالي", int(t.get("count") or -1) == 2, t.get("count"))
chk("إجمالي المسجلين", int(t.get("registered") or -1) == 3, t.get("registered"))
chk("إجمالي المحصّل", int(t.get("paid") or -1) == 60, t.get("paid"))
chk("إجمالي المتأخر", int(t.get("due") or -1) == 240, t.get("due"))
chk("المفتوح في الإجمالي = ١", int(t.get("open") or -1) == 1, t.get("open"))

ui = open(os.path.join(ROOT, "public", "screens2.js"), encoding="utf-8").read()
app = open(os.path.join(ROOT, "public", "app.js"), encoding="utf-8").read()
chk("في شاشة لوحة الأنشطة", "S.actdash = function" in ui and "/api/act/dashboard" in ui, "")
chk("الشاشة في قايمة المزيد", "id: 'actdash'" in app, "")
chk("الشاشة فيها أرقام محصّل ومتأخر", "محصّل" in ui and "متأخر" in ui, "")

if not KEEP:
    psql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (%d,%d))" % (A1, A2))
    psql("delete from act_reg where activity_id in (%d,%d)" % (A1, A2))
    psql("delete from act_activity where id in (%d,%d)" % (A1, A2))
    chk("التنظيف شال بيانات الفحص", psql("select count(*) from act_activity where id in (%d,%d)" % (A1, A2)) == "0", "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
