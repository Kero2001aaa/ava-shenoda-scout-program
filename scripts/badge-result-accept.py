#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٤.٦.٢: كشف نتيجة الفرد — الحساب من السيرفر بالأوزان اللي في القاعدة، وبنقارنه بحساب مستقل من SQL.
  python3 scripts/badge-result-accept.py
"""
import json, os, subprocess, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = open("/tmp/tok_master_fx.txt").read().strip()
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def b2(body):
    rq = urllib.request.Request(BASE + "/api/badges2", data=json.dumps(body).encode(), method="POST")
    rq.add_header("cookie", "scout_sid=" + TOK)
    rq.add_header("content-type", "application/json")
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


BID = 9001
MEM = int(psql("select id from members where sector = 'كشافة' order by id limit 1"))
if not MEM:
    MEM = int(psql("select id from members order by id limit 1"))
SEC = psql("select sector from members where id=%d" % MEM)
psql("delete from badge_att where badge_id=%d" % BID)
psql("delete from badge_raw where badge_id=%d" % BID)
psql("delete from badge_weight where badge_id=%d" % BID)
psql("delete from badge_def where id=%d" % BID)
psql("insert into badge_def(id,name,sector,pass_mark,days,active) values (%d,'شارة فحص النتيجة','%s',70,4,true)" % (BID, SEC))
for i, (comp, lbl, w, mx) in enumerate([("attendance", "الحضور", 40, 40), ("submission", "التحضير", 20, 10), ("exam", "الاختبار", 40, 100)]):
    psql("insert into badge_weight(id,badge_id,component,label,weight,max_raw,active) values (%d,%d,'%s','%s',%d,%d,true)" % (BID * 10 + i, BID, comp, lbl, w, mx))
psql("insert into badge_raw(id,badge_id,member_id,submission,discussion,memorisation,practical,exam) values ((select coalesce(max(id),0)+1 from badge_raw),%d,%d,8,0,0,0,75)" % (BID, MEM))
# ٣ أيام حضور × ١٠ درجات لليوم = ٣٠ خام (أقصى الحضور = أيام الشارة ٤ × ١٠ = ٤٠)
psql("insert into badge_att(id,badge_id,member_id,day_no,present,interact) values ((select coalesce(max(id),0)+1 from badge_att),%d,%d,1,30,0)" % (BID, MEM))
chk("بيانات فحص الشارة اتزرعت", psql("select count(*) from badge_weight where badge_id=%d" % BID) == "3", "")

st, j = b2({"op": "eval", "badge_id": BID, "member_id": MEM})
chk("حساب النتيجة بيرجع 200", st == 200 and (j or {}).get("ok") is True, (st, str(j)[:70]))
parts = {p["component"]: p for p in (j.get("parts") or [])}
chk("الأجزاء التلاتة راجعة", set(parts) == {"attendance", "submission", "exam"}, list(parts))
# حساب مستقل من SQL
exp_att = 30 * 40 / 40.0          # حضور ٣٠ خام (٣ أيام × ١٠)، أقصى ٤ أيام × ١٠، وزن ٤٠
exp_sub = 8 * 20 / 10.0           # تحضير ٨ من ١٠، وزن ٢٠
exp_exam = 75 * 40 / 100.0        # اختبار ٧٥ من ١٠٠، وزن ٤٠
exp_total = exp_att + exp_sub + exp_exam
chk("درجة الحضور مطابقة للحساب", abs(float(parts["attendance"]["got"]) - exp_att) < 0.01, (exp_att, parts["attendance"]["got"]))
chk("درجة التحضير مطابقة", abs(float(parts["submission"]["got"]) - exp_sub) < 0.01, (exp_sub, parts["submission"]["got"]))
chk("درجة الاختبار مطابقة", abs(float(parts["exam"]["got"]) - exp_exam) < 0.01, (exp_exam, parts["exam"]["got"]))
chk("المجموع مطابق للحساب المستقل", abs(float(j.get("total") or 0) - exp_total) < 0.01, (round(exp_total, 2), j.get("total")))
chk("النتيجة «إجتاز» لأن المجموع فوق الدرجة", j.get("passed") is True and j.get("verdict") == "إجتاز", (j.get("verdict"), j.get("pass_mark")))
chk("أقصى درجات الحضور محسوب من أيام الشارة", float(parts["attendance"]["max_raw"]) == 40.0, parts["attendance"]["max_raw"])

# تحت درجة الاجتياز
psql("update badge_raw set exam = 10 where badge_id=%d and member_id=%d" % (BID, MEM))
st2, j2 = b2({"op": "eval", "badge_id": BID, "member_id": MEM})
chk("لما الدرجة تقل عن المطلوب النتيجة «لم يجتز»", j2.get("passed") is False and j2.get("verdict") == "لم يجتز", (j2.get("total"), j2.get("verdict")))
chk("المجموع الجديد أقل من القديم", float(j2.get("total") or 0) < float(j.get("total") or 0), (j2.get("total"), j.get("total")))

# كشف القطاع
st3, j3 = b2({"op": "roster", "badge_id": BID})
chk("كشف النتيجة بيرجع صفوف القطاع", st3 == 200 and len(j3.get("rows") or []) > 0, (st3, len(j3.get("rows") or [])))
chk("كل صف فيه اسم ونتيجة", all(r.get("name") and r.get("verdict") for r in (j3.get("rows") or [])), "")

# الشاشة
ui = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
chk("الشاشة فيها كارت كشف النتيجة", "كشف نتيجة الفرد" in ui, "")
chk("الشاشة بتنادي حساب النتيجة من السيرفر", "op: 'roster'" in ui, "")
chk("الشاشة بتوري المجموع ودرجة الاجتياز", "درجة الاجتياز" in ui and "المجموع" in ui, "")
chk("الشاشة بتوري النتيجة بلون مختلف", "'paid' : 'none'" in ui or "chip ${r.passed" in ui, "")

# تنظيف
psql("delete from badge_att where badge_id=%d" % BID)
psql("delete from badge_raw where badge_id=%d" % BID)
psql("delete from badge_weight where badge_id=%d" % BID)
psql("delete from badge_def where id=%d" % BID)
chk("التنظيف شال بيانات الفحص", psql("select count(*) from badge_def where id=%d" % BID) == "0", "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
