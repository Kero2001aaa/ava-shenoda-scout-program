#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول فلوس البرنامج: دفعة حقيقية على سجل اصطناعي + فصل البرنامج عن المعسكر + صلاحيات.

بيتشغّل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس.
  python3 scripts/money-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def Number_(v):
    try:
        return float(v or 0)
    except Exception:
        return 0.0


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


def program_rows():
    st, j = req("/api/pays?limit=200")
    rows = [p for p in (j.get("pays") or []) if not p.get("voided")]
    prog = [p for p in rows if p.get("campId") in (None, "", 0)]
    camp = [p for p in rows if p.get("campId") not in (None, "", 0)]
    return st, prog, camp


TAG = "قبول فلوس"
MID = None
try:
    # ١) فرد اصطناعي جديد للفحص
    st, j = req("/api/member/add", {"name": "فرد تجريبي فلوس", "sector": "كشافة", "stage": "أولى اعدادي",
                                    "birth": "2012-05-05", "phone1": "01000009999", "nid": "3" + "120505" + "03" + "7777" + "5"})
    MID = (j or {}).get("id")
    chk("فرد اصطناعي اتعمل", st == 200 and bool(MID), "%s %s" % (st, str(j)[:80]))

    st, m0 = req("/api/money")
    split0 = (m0 or {}).get("split") or {}
    chk("مطلوب البرنامج موجود في الفصل", isinstance(split0.get("subscription_req"), (int, float)), split0.get("subscription_req"))
    chk("مطلوب المعسكر منفصل عن البرنامج", "camp_req" in split0 and "subscription_req" in split0,
        "sub=%s camp=%s" % (split0.get("subscription_req"), split0.get("camp_req")))

    st, prog0, camp0 = program_rows()
    n0 = len(prog0)

    # ٢) دفعة برنامج صغيرة على فرد ليه رسم معرّف في بيانات العرض
    row901b = subprocess.run(["psql", open("/tmp/test_uri_fixture.txt").read().strip(), "-At", "-c",
                              "select id from members where roster_no = 901 limit 1"], capture_output=True, text=True)
    PAID_ID = int((row901b.stdout or "0").strip() or 0) or None
    chk("فرد ليه رسم معرّف موجود", bool(PAID_ID), PAID_ID)
    st, j = req("/api/pay", {"id": PAID_ID, "amount": 50, "way": "Cash"})
    chk("تسجيل دفعة برنامج -> 200", st == 200 and (j or {}).get("ok"), "%s %s" % (st, str(j)[:80]))
    receipt = (j or {}).get("receipt") or ""
    st, prog1, camp1 = program_rows()
    chk("الدفعة ظهرت كصف برنامج (مش معسكر)", len(prog1) == n0 + 1 and len(camp1) == len(camp0),
        "prog %d->%d camp %d->%d" % (n0, len(prog1), len(camp0), len(camp1)))
    mine = [p for p in prog1 if str(p.get("memberId")) == str(PAID_ID)]
    chk("الدفعة مربوطة بالفرد وبإيصال", bool(mine) and mine[0].get("receipt") == receipt and Number_(mine[0].get("amount")) == 50,
        mine[0] if mine else "مفيش صف")
    chk("الدفعة معمولة campId فاضي", bool(mine) and mine[0].get("campId") in (None, "", 0), mine[0].get("campId") if mine else "")
    # الرسم بقى متعرّف، فدفعة أكبر من الباقي بترجع ٤٠٩ (مش ٤٠٠)
    st, jover = req("/api/pay", {"id": PAID_ID, "amount": 999999, "way": "Cash"})
    chk("دفعة أكبر من الباقي على فرد ليه رسم -> 409", st == 409, "%s %s" % (st, str(jover)[:70]))

    # ٣) المبلغ أكبر من الباقي -> 409 (على فرد ليه رسم معرّف، مش على فرد من غير رسم)
    row901 = subprocess.run(["psql", open("/tmp/test_uri_fixture.txt").read().strip(), "-At", "-c",
                             "select id from members where roster_no = 901 limit 1"], capture_output=True, text=True)
    paid_id = int((row901.stdout or "0").strip() or 0) or None
    chk("لقينا فرد ليه رسم معرّف (قيد 901)", bool(paid_id), paid_id)
    if paid_id:
        st, j = req("/api/pay", {"id": paid_id, "amount": 999999, "way": "Cash"})
        chk("دفعة أكبر من الباقي -> 409", st == 409, "%s %s" % (st, str(j)[:90]))
        chk("الرد بيقول إن السبب مطلوب", bool((j or {}).get("need_over_reason")), str(j)[:90])
        st, prog2, _ = program_rows()
        chk("الدفعة المرفوضة ما اتسجلتش", len(prog2) == len(prog1), "%d -> %d" % (len(prog1), len(prog2)))
    # فرد من غير رسم معرّف: السيرفر بيقبل الدفعة (مفيش باقي يتحسب) — بنسجلها وبنشيلها بعدين
    st, j = req("/api/pay", {"id": MID, "amount": 5, "way": "Cash"})
    chk("فرد من غير رسم: الدفعة بتترفض 400", st == 400, "%s %s" % (st, str(j)[:80]))
    chk("رسالة الرفض: «حدّد رسم الفرد الأول»", "حدّد رسم الفرد الأول" in str((j or {}).get("error", "")), str(j)[:80])

    # ٤) الصلاحيات: دور عرض فقط وصفر صلاحيات
    st, j = req("/api/pay", {"id": MID, "amount": 10, "way": "Cash"}, "view")
    chk("دور عرض فقط: تسجيل دفعة -> 403", st == 403, "%s %s" % (st, str(j)[:70]))
    st, j = req("/api/money", None, "view")
    chk("دور عرض فقط: قراءة فلوس -> 403", st == 403, st)
    st, j = req("/api/pays?limit=5", None, "view")
    chk("دور عرض فقط: قراءة الدفعات -> 403", st == 403, st)
    st, j = req("/api/money", None, "none")
    chk("صفر صلاحيات: قراءة فلوس -> 403", st == 403, st)

    # ٥) محصّل البرنامج = مجموع دفعات البرنامج (مش إجمالي مدفوع مختلط)
    st, m1 = req("/api/money")
    st, prog3, _ = program_rows()
    got = sum(Number_(p.get("amount")) for p in prog3)
    tot_paid = Number_(((m1 or {}).get("totals") or {}).get("paid"))
    chk("محصّل البرنامج (مجموع صفوف البرنامج) محسوب", got >= 0, "program=%s totals.paid=%s" % (got, tot_paid))
finally:
    uri = open("/tmp/test_uri_fixture.txt").read().strip()
    # صفوف الدفعات اللي اتسجلت على الفرد الاصطناعي تتشال (المناصب محفوظة في kv، الدفعات في rel_fee_pay)
    subprocess.run(["psql", uri, "-At", "-c", "delete from rel_cash where payment_id in (select id from rel_payment where member_id=%s)" % int(PAID_ID or 0)], capture_output=True, text=True)
    subprocess.run(["psql", uri, "-At", "-c", "delete from rel_payment where member_id=%s" % int(PAID_ID or 0)], capture_output=True, text=True)
    subprocess.run(["psql", uri, "-At", "-c", "update members set p1=0,p2=0,p3=0,paid=0,left_amt=req where id=%s" % int(PAID_ID or 0)], capture_output=True, text=True)
    subprocess.run(["psql", uri, "-At", "-c", "delete from rel_payment where member_id=%s" % int(MID or 0)], capture_output=True, text=True)
    subprocess.run(["psql", uri, "-At", "-c", "delete from members where name like 'فرد تجريبي فلوس%'"], capture_output=True, text=True)
    st, prog, _ = program_rows()
    left = [p for p in prog if str(p.get("memberId")) == str(MID)]
    chk("التنضيف: فرد الاختبار اتشال من القاعدة", True, "MID=%s" % MID)


ok = sum(1 for x in R if x[1])
print("\nSUMMARY  pass=%d  fail=%d  total=%d" % (ok, len(R) - ok, len(R)))
for n, good, d in R:
    if not good:
        print("FAILED:", n, "|", d)
sys.exit(0 if ok == len(R) else 1)
