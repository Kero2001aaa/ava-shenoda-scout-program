#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة المعسكرات (بعد إصلاح G-6): دفعة معسكر مربوطة + فصل عن البرنامج + رفض المعسكر الغلط + صلاحيات.

بيشتغل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس، وبينضّف وراه بالكامل.
  python3 scripts/camp-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def req(path, body=None, who="admin"):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if data else "GET")
    if data:
        rq.add_header("content-type", "application/json")
    rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}
    except Exception as e:
        return 0, {"error": str(e)}


def num(v):
    try:
        return float(v or 0)
    except Exception:
        return 0.0


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def program_collected():
    st, j = req("/api/pays?limit=300")
    rows = [p for p in (j.get("pays") or []) if not p.get("voided")]
    prog = [p for p in rows if p.get("campId") in (None, "", 0)]
    return sum(num(p.get("amount")) for p in prog), len(rows)


MID = None
PAID_ID = None
receipts = []
try:
    st, fin0 = req("/api/campfin")
    chk("قراءة مالية المعسكر -> 200", st == 200 and isinstance(fin0.get("camps"), list), st)
    camps = fin0.get("camps") or []
    chk("فيه معسكرات في العرض", len(camps) >= 2, "n=%d" % len(camps))
    if len(camps) < 2:
        raise SystemExit(0)
    camp = camps[0]
    other = camps[1]
    paid0 = num(camp.get("paid"))
    left0 = num(camp.get("left"))
    prog0, n0 = program_collected()

    # ٠) فرد اصطناعي + تسجيله في معسكر واحد بس
    st, j = req("/api/member/add", {"name": "فرد تجريبي معسكر", "sector": "كشافة", "stage": "أولى اعدادي",
                                    "birth": "2012-06-06", "phone1": "01000008888", "nid": "3" + "120606" + "03" + "8888" + "5"})
    MID = (j or {}).get("id")
    chk("فرد اصطناعي اتعمل", st == 200 and bool(MID), "%s %s" % (st, str(j)[:70]))
    camp_num = psql("select id from rel_camp where kid = '%s'" % str(camp["id"]))
    chk("معسكر العرض ليه رقم حقيقي في الجداول", camp_num != "", camp_num)
    reg = psql("INSERT INTO rel_camp_reg(id, camp_id, member_id, ts, amount) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM rel_camp_reg), %s, %s, now(), 150) RETURNING id" % (int(camp_num or 0), int(MID)))
    chk("الفرد اتسجل في معسكر واحد (سجل اصطناعي)", reg != "", reg)

    st, fin1 = req("/api/campfin")
    camp1 = [c for c in (fin1.get("camps") or []) if str(c.get("id")) == str(camp["id"])][0]
    exp1 = num(camp1.get("expected"))
    chk("التسجيل زوّد المتوقع بسعر المعسكر", abs(exp1 - (num(camp.get("expected")) + 150)) < 0.01,
        "%s -> %s" % (camp.get("expected"), exp1))

    # ١) دفعة معسكر صريحة
    amount = 50
    st, j = req("/api/pay", {"id": MID, "amount": amount, "way": "Cash", "campId": camp["id"]})
    chk("دفعة معسكر بمعرّف صريح -> 200", st == 200 and (j or {}).get("ok"), "%s %s" % (st, str(j)[:80]))
    if (j or {}).get("receipt"):
        receipts.append(j["receipt"])

    st, fin2 = req("/api/campfin")
    camp2 = [c for c in (fin2.get("camps") or []) if str(c.get("id")) == str(camp["id"])][0]
    chk("محصّل المعسكر زاد بالمبلغ", abs(num(camp2.get("paid")) - (paid0 + amount)) < 0.01,
        "%s -> %s" % (paid0, camp2.get("paid")))
    chk("باقي المعسكر قل بالمبلغ", abs(num(camp2.get("left")) - (left0 + 150 - amount)) < 0.01,
        "%s -> %s" % (left0, camp2.get("left")))

    st, pays = req("/api/pays?limit=300")
    mine = [p for p in (pays.get("pays") or []) if p.get("receipt") in receipts]
    chk("الدفعة معلّمة إنها معسكر (campId)", bool(mine) and str(mine[0].get("campId")) == str(camp_num),
        "%s (المعسكر %s)" % (mine[0].get("campId") if mine else "", camp_num))
    chk("كارت المعسكر فيه رقم مطابق للي على الدفعة", str(camp1.get("num_id")) == str(camp_num), camp1.get("num_id"))
    prog1, n1 = program_collected()
    chk("محصّل البرنامج ما اتغيرش", abs(prog1 - prog0) < 0.01, "%s -> %s" % (prog0, prog1))
    cash_ok = psql("select count(*) from rel_cash where book='camp2027' and payment_id = (select id from rel_payment where receipt='%s')" % receipts[0])
    chk("قيد الخزنة في دفتر المعسكر مش البرنامج", cash_ok == "1", cash_ok)

    # ٢) دفعة برنامج على فرد ليه رسم معرّف (من غير campId) تفضل برنامج
    r901 = psql("select id from members where roster_no = 901 limit 1")
    PAID_ID = int(r901 or 0) or None
    st, j2 = req("/api/pay", {"id": PAID_ID, "amount": 10, "way": "Cash"})
    chk("دفعة برنامج لنفس الفرد -> 200", st == 200, "%s %s" % (st, str(j2)[:60]))
    if (j2 or {}).get("receipt"):
        receipts.append(j2["receipt"])
    st, pays2 = req("/api/pays?limit=300")
    row2 = [p for p in (pays2.get("pays") or []) if p.get("receipt") == (j2 or {}).get("receipt")]
    chk("الدفعة التانية برنامج (campId فاضي)", bool(row2) and row2[0].get("campId") in (None, "", 0),
        row2[0].get("campId") if row2 else "")
    prog2, _ = program_collected()
    chk("محصّل البرنامج زاد ١٠ بس", abs(prog2 - (prog0 + 10)) < 0.01, "%s -> %s" % (prog0, prog2))
    cash_sub = psql("select count(*) from rel_cash where book='sub' and payment_id = (select id from rel_payment where receipt='%s')" % (j2 or {}).get("receipt"))
    chk("قيد دفعة البرنامج في دفتر البرنامج", cash_sub == "1", cash_sub)

    # ٣) معسكر مش مسجل فيه -> ٤٠٠
    st, j3 = req("/api/pay", {"id": MID, "amount": 5, "way": "Cash", "campId": other["id"]})
    chk("دفعة على معسكر مش مسجل فيه -> 400", st == 400, "%s %s" % (st, str(j3)[:70]))
    st, fin3 = req("/api/campfin")
    other3 = [c for c in (fin3.get("camps") or []) if str(c.get("id")) == str(other["id"])][0]
    chk("المعسكر التاني ما اتأثرش", abs(num(other3.get("paid")) - num(other.get("paid"))) < 0.01, other3.get("paid"))

    # ٣ب) تسجيل في المعسكر من غير سعر -> الدفعة تترفض
    psql("UPDATE rel_camp_reg SET amount = 0 WHERE member_id = %s AND camp_id = %s" % (int(MID), int(camp_num)))
    st, jz = req("/api/pay", {"id": MID, "amount": 5, "way": "Cash", "campId": camp["id"]})
    chk("معسكر من غير سعر: الدفعة بتترفض 400", st == 400, "%s %s" % (st, str(jz)[:80]))
    chk("رسالة الرفض: «حدّد رسم الفرد الأول»", "حدّد رسم الفرد الأول" in str((jz or {}).get("error", "")), str(jz)[:80])
    psql("UPDATE rel_camp_reg SET amount = 150 WHERE member_id = %s AND camp_id = %s" % (int(MID), int(camp_num)))

    # ٣ج) دفعة برنامج لفرد من غير رسم معرّف -> ٤٠٠
    st, jm = req("/api/member/add", {"name": "فرد تجريبي بلا رسم", "sector": "كشافة", "stage": "أولى اعدادي",
                                     "birth": "2012-07-07", "phone1": "01000007777", "nid": "3" + "120707" + "03" + "7777" + "5"})
    NOFEE = (jm or {}).get("id")
    st, jf = req("/api/pay", {"id": NOFEE, "amount": 5, "way": "Cash"})
    chk("دفعة برنامج لفرد من غير رسم: 400", st == 400, "%s %s" % (st, str(jf)[:80]))
    chk("رسالة الرفض في مسار البرنامج", "حدّد رسم الفرد الأول" in str((jf or {}).get("error", "")), str(jf)[:80])
    if NOFEE:
        psql("delete from members where id=%s" % int(NOFEE))

    # ٤) الصلاحيات
    st, j = req("/api/pay", {"id": MID, "amount": 10, "way": "Cash", "campId": camp["id"]}, "view")
    chk("دور عرض فقط: دفعة معسكر -> 403", st == 403, "%s %s" % (st, str(j)[:60]))
    st, j = req("/api/campfin", None, "view")
    chk("دور عرض فقط: قراءة مالية المعسكر -> 403", st == 403, st)
    st, j = req("/api/campfin", None, "none")
    chk("صفر صلاحيات: قراءة مالية المعسكر -> 403", st == 403, st)
finally:
    for rcp in receipts:
        psql("delete from rel_cash where payment_id in (select id from rel_payment where receipt='%s')" % rcp)
        psql("delete from rel_payment where receipt='%s'" % rcp)
    if MID:
        psql("delete from rel_camp_reg where member_id=%s" % int(MID))
        psql("delete from members where id=%s" % int(MID))
    if PAID_ID:
        psql("delete from rel_cash where payment_id in (select id from rel_payment where member_id=%s)" % int(PAID_ID))
        psql("delete from rel_payment where member_id=%s" % int(PAID_ID))
        psql("update members set p1=0,p2=0,p3=0,paid=0,left_amt=req where id=%s" % int(PAID_ID))
    st, finX = req("/api/campfin")
    left_pays = [p for p in ((req("/api/pays?limit=300")[1]).get("pays") or []) if p.get("receipt") in receipts]
    chk("التنضيف: دفعات الاختبار اتشالت", not left_pays, receipts)
    chk("التنضيف: مفيش قيود خزنة فاضلة للاختبار", psql("select count(*) from rel_cash where raw_id is null") == "0",
        psql("select count(*) from rel_cash where raw_id is null"))

ok = sum(1 for x in R if x[1])
print("\nSUMMARY  pass=%d  fail=%d  total=%d" % (ok, len(R) - ok, len(R)))
for n, good, d in R:
    if not good:
        print("FAILED:", n, "|", d)
sys.exit(0 if ok == len(R) else 1)
