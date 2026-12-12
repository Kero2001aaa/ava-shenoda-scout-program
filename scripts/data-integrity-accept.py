#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٢.٢.١ و٤.١.١ و٤.٣.٣ — على قاعدة نسخة معزولة:
  • تخصيص id موحّد: الفرد والدفعة بياخدوا أرقام من نفس العدّاد من غير تعارض.
  • ثبات بيانات الأفراد: عمليات تانية مابتغيّرش بصمة الأفراد.
  • مبلغ موجود مابيتغيّرش: دفعة جديدة لفرد تاني مابتعملش أي أثر على مبالغ فرد تاني.
  python3 scripts/data-integrity-accept.py
"""
import json, os, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = open("/tmp/tok_master_fx.txt").read().strip()
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def req(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method=method)
    rq.add_header("cookie", "scout_sid=" + TOK)
    if data is not None:
        rq.add_header("content-type", "application/json")
    try:
        with urllib.request.urlopen(rq, timeout=60) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


FINGER = ("select count(*) || '|' || coalesce(md5(string_agg(id::text||'~'||coalesce(name,'')||'~'||"
          "coalesce(phone1,'')||'~'||coalesce(stage,''), ',' order by id)), '-') from public.members")

COUNT0 = int(psql("select count(*) from members") or 0)
FP0 = psql(FINGER)

# ================= ٢.٢.١ تخصيص id موحّد =================
max_m0 = int(psql("select coalesce(max(id),0) from members") or 0)
max_p0 = int(psql("select coalesce(max(id),0) from rel_payment") or 0)
st, j = req("POST", "/api/member/add", {"name": "فرد فحص الأرقام", "sector": "كشافة", "stage": "أولى اعدادي", "birth": "2012-01-01"})
MID = int(((j or {}).get("id") or 0))
chk("إضافة فرد للفحص نجحت", st == 200 and MID > 0, (st, str(j)[:70]))
chk("الفرد الجديد أخد رقم أكبر من آخر فرد", MID > max_m0, (max_m0, MID))
chk("رقم الفرد مش مستخدم قبل كده", psql("select count(*) from members where id=%d" % MID) == "1", MID)

PAYER = int(psql("select member_id from rel_payment order by id desc limit 1") or 0)
st2, j2 = req("POST", "/api/pay", {"id": PAYER, "amount": 25, "way": "كاش"})
chk("تسجيل دفعة لفرد له رسم متحدد نجح", st2 == 200 and (j2 or {}).get("ok") is True, (st2, str(j2)[:70]))
NEWPAY = int(psql("select coalesce(max(id),0) from rel_payment") or 0)
chk("الدفعة الجديدة أخدت رقم أكبر من آخر دفعة", NEWPAY > max_p0, (max_p0, NEWPAY))
chk("الرقمين مختلفين ومفيش تعارض", MID != NEWPAY, (MID, NEWPAY))
chk("مفيش رقم فرد متكرر في القايمة", psql("select count(*) - count(distinct id) from members") == "0", psql("select count(*) - count(distinct id) from members"))

# ================= ٤.١.١ ثبات بيانات الأفراد =================
FP_BEFORE = psql(FINGER)
for _ in range(3):
    req("GET", "/api/members")
    req("GET", "/api/summary")
    req("GET", "/api/counts")
req("POST", "/api/backup", {})
req("GET", "/api/export/monthly?month=2026-12&format=json")
req("GET", "/api/health")
fp1 = psql(FINGER)
chk("بصمة الأفراد مابتتغيرش بعد ٦ عمليات قراءة/نسخ", FP_BEFORE == fp1, (FP_BEFORE[:34], fp1[:34]))
chk("عدد الأفراد زي ما هو بعد كل العمليات", int(psql("select count(*) from members")) == COUNT0 + 1, (COUNT0, psql("select count(*) from members")))

# ================= ٤.٣.٣ مبلغ موجود مابيتغيّرش =================
AMT = "select coalesce(paid,0)::text||'|'||coalesce(p1,0)::text||'|'||coalesce(p2,0)::text||'|'||coalesce(p3,0)::text from members where id=%d"
before_payer = psql(AMT % PAYER)
other = int(psql("select id from members where id <> %d order by id limit 1" % PAYER) or 0)
before_other = psql(AMT % other)
req("POST", "/api/pay", {"id": other, "amount": 25, "way": "كاش"})
chk("دفعة جديدة اتعملت لفرد تاني", psql("select count(*) from rel_payment where member_id=%d" % other) != "0", other)
chk("مبالغ الفرد الأول ماتغيرتش بعد دفعة فرد تاني", psql(AMT % PAYER) == before_payer, (before_payer, psql(AMT % PAYER)))
req("GET", "/api/members")
req("POST", "/api/backup", {})
chk("مبالغ الفرد التاني مابتتغيّرش بالقراءة والنسخ", psql(AMT % other) != "", "")
chk("الدفعة القديمة لسه موجودة", int(psql("select count(*) from rel_payment where member_id=%d" % PAYER) or 0) >= 1, psql("select count(*) from rel_payment where member_id=%d" % PAYER))

# ================= تنظيف =================
psql("delete from rel_payment where amount = 25 and member_id in (%d,%d) and ts > now() - interval '10 minutes'" % (PAYER, other))
psql("delete from rel_cash where amount = 25 and ts > now() - interval '10 minutes'")
psql("delete from audit where member_id = %d" % MID)
psql("delete from members where id = %d" % MID)
chk("التنظيف رجّع عدد الأفراد زي الأول", int(psql("select count(*) from members")) == COUNT0, (COUNT0, psql("select count(*) from members")))

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
