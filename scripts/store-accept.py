#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة المخزن (العقد الحقيقي على الجداول): صنف · تسليم عهدة · استلام · اعتماد · رفض · مستهلك · الصلاحيات.

بيشتغل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس، وبينضّف وراه بالكامل.
  python3 scripts/store-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.parse, urllib.error

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
IT1 = "صنف اختبار بيرجع"
IT2 = "صنف اختبار مستهلك"
IT3 = "صنف اختبار باعتماد"
KEY = "زهرات|904"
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


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def store(who="admin"):
    st, j = req("/api/store", None, who)
    return (j.get("items") or []), (j.get("moves") or [])


def item_by_name(n):
    return next((i for i in store()[0] if i.get("name") == n), None)


def outs_of(n):
    return [m for m in store()[1] if m.get("name") == n and (m.get("direction") or "خروج") == "خروج"]


def rets_of(n):
    return [m for m in store()[1] if m.get("name") == n and m.get("direction") == "رجوع"]


def cleanup():
    for i in store()[0]:
        if str(i.get("name") or "").startswith("صنف اختبار"):
            req("/api/store", {"op": "item.del", "id": i.get("id")})
    # لو فيه عهد مفتوحة بتمنع الحذف: امسح الحركات الأول
    for m in store()[1]:
        if str(m.get("name") or "").startswith("صنف اختبار"):
            req("/api/store", {"op": "move.del", "moveId": m.get("id")})
    for i in store()[0]:
        if str(i.get("name") or "").startswith("صنف اختبار"):
            req("/api/store", {"op": "item.del", "id": i.get("id")})


cleanup()
try:
    st, j = req("/api/store")
    chk("GET /api/store بيرجع 200 وأصناف وحركات", st == 200 and "items" in j and "moves" in j, st)

    st, j = req("/api/store", {"op": "item.add", "name": IT1, "qty": 10, "type": "بيرجع"})
    it1 = item_by_name(IT1)
    chk("إضافة صنف بيرجع: 200", st == 200 and it1 is not None, st)
    chk("الصنف ظاهر بكميته المتاحة 10", it1 and it1.get("available") == 10, it1 and it1.get("available"))
    req("/api/store", {"op": "item.add", "name": IT2, "qty": 5, "type": "مستهلك"})
    it2 = item_by_name(IT2)
    chk("إضافة صنف مستهلك: 200", it2 is not None and it2.get("type") == "مستهلك", it2 and it2.get("type"))
    # الاعتماد صلاحية مستقلة (store_approve) ومالك الحساب مش عنده الصلاحية دي دلوقتي — الفجوة G-9
    st, j = req("/api/store", {"op": "item.add", "name": IT3, "qty": 4, "type": "بيرجع", "needs_approval": True})
    chk("علم «يحتاج اعتماد» محتاج صلاحية الاعتماد (403)", st == 403 and "الاعتماد" in str(j.get("error") or ""), (st, j.get("error")))
    st, j = req("/api/store", {"op": "item.add", "name": "", "qty": 3})
    chk("صنف من غير اسم: مرفوض 400", st == 400, st)

    I1, I2 = it1.get("id"), it2.get("id")

    st, j = req("/api/store", {"op": "out", "id": I1, "qty": 99, "key": KEY})
    chk("تسليم أكبر من المتاح: مرفوض 409", st == 409, (st, j.get("error")))
    st, j = req("/api/store", {"op": "out", "id": I1, "qty": 1, "key": "قطاع وهمي|99999"})
    chk("تسليم لفرد مش موجود: مرفوض 404", st == 404, (st, j.get("error")))

    st, j = req("/api/store", {"op": "out", "id": I1, "qty": 3, "key": KEY})
    chk("تسليم عهدة: 200", st == 200, st)
    it1b = item_by_name(IT1)
    chk("المتاح نقص لـ 7 واللي بره 3", it1b and it1b.get("available") == 7 and it1b.get("out_net") == 3,
        it1b and (it1b.get("available"), it1b.get("out_net")))
    o1 = outs_of(IT1)
    chk("حركة خروج بحالة عهدة", len(o1) == 1 and o1[0].get("state") == "عهدة", o1 and o1[0].get("state"))
    chk("الحركة مربوطة بالفرد", o1 and (o1[0].get("member") or "").strip() == "فرد تجريبي رابع", o1 and o1[0].get("member"))
    OUT1 = o1[0].get("id") if o1 else 0

    st, j = req("/api/store", {"op": "return", "moveId": OUT1, "qty": 2, "condition": "سليم", "note": "رجعت ٢"})
    chk("استلام جزئي (2 من 3): 200", st == 200, (st, j.get("error")))
    it1c = item_by_name(IT1)
    chk("الباقي بره المخزن بقى 1", it1c and it1c.get("out_net") == 1, it1c and it1c.get("out_net"))
    chk("حركة الرجوع اتسجلت", len(rets_of(IT1)) == 1, len(rets_of(IT1)))
    chk("العهدة لسه مفتوحة لأن فيه باقي", (outs_of(IT1)[0].get("state") == "عهدة"), outs_of(IT1)[0].get("state"))

    st, j = req("/api/store", {"op": "return", "moveId": OUT1, "qty": 1, "condition": "سليم"})
    chk("استلام الباقي: العهدة اتقفلت (رجوع سليم)", (outs_of(IT1)[0].get("state") == "رجوع سليم"), outs_of(IT1)[0].get("state"))
    it1d = item_by_name(IT1)
    chk("المتاح رجع 10 واللي بره صفر", it1d and it1d.get("available") == 10 and it1d.get("out_net") == 0,
        it1d and (it1d.get("available"), it1d.get("out_net")))

    # ---------- مستهلك: الكمية بتنقص ومبترجعش ----------
    req("/api/store", {"op": "out", "id": I2, "qty": 2, "key": KEY})
    it2b = item_by_name(IT2)
    chk("صنف مستهلك: الكمية نقصت لـ 3", it2b and it2b.get("qty") == 3, it2b and it2b.get("qty"))
    OUT2 = outs_of(IT2)[0].get("id")
    req("/api/store", {"op": "return", "moveId": OUT2, "qty": 2, "condition": "سليم"})
    it2c = item_by_name(IT2)
    chk("صنف مستهلك: الكمية مبترجعش لما يرجع", it2c and it2c.get("qty") == 3, it2c and it2c.get("qty"))

    # ---------- الاعتماد (صلاحية مستقلة) ----------
    st, j = req("/api/store", {"op": "approve", "moveId": OUT2})
    chk("اعتماد الرجوع من غير صلاحية الاعتماد: 403", st == 403 and "الاعتماد" in str(j.get("error") or ""), (st, j.get("error")))
    st, j = req("/api/store", {"op": "reject", "moveId": OUT2, "reason": "ناقص"})
    chk("رفض الرجوع من غير صلاحية الاعتماد: 403", st == 403, (st, j.get("error")))
    st, j = req("/api/store", {"op": "return", "moveId": 999999999, "qty": 1})
    chk("استلام حركة مش موجودة: 404", st == 404, st)

    # ---------- حذف ----------
    req("/api/store", {"op": "out", "id": I1, "qty": 1, "key": KEY})
    st, j = req("/api/store", {"op": "item.del", "id": I1})
    chk("حذف صنف عليه عهدة مفتوحة: ممنوع 400", st == 400 and "عهدة" in str(j.get("error") or ""), (st, j.get("error")))
    OUT4 = [o for o in outs_of(IT1) if o.get("state") == "عهدة"][0].get("id")
    st, j = req("/api/store", {"op": "move.del", "moveId": OUT4})
    chk("حذف الحركة: 200", st == 200, st)
    st, j = req("/api/store", {"op": "item.del", "id": I1})
    chk("حذف الصنف بعد شيل العهدة: مسموح", st == 200 and item_by_name(IT1) is None, st)

    # ---------- الصلاحيات ----------
    st, j = req("/api/store", None, "view")
    chk("عرض فقط: بيقرا المخزن (200)", st == 200 and "items" in j, st)
    st, j = req("/api/store", {"op": "item.add", "name": IT1 + " ٢", "qty": 1}, "view")
    chk("عرض فقط: إضافة صنف ممنوعة 403", st == 403, st)
    st, j = req("/api/store", {"op": "out", "id": I2, "qty": 1, "key": KEY}, "view")
    chk("عرض فقط: تسليم صنف ممنوع 403", st == 403, st)
    st, j = req("/api/store", None, "none")
    chk("بدون صلاحيات: المخزن ممنوع 403", st == 403, st)

    # ---------- الشاشة ----------
    rq = urllib.request.Request(BASE + "/app/store.html")
    with urllib.request.urlopen(rq, timeout=20) as r:
        html = r.read().decode("utf-8", "replace")
    chk("صفحة المخزن بتتحمّل", r.status == 200 and "store.js" in html, r.status)
    chk("فيها كارت صنف جديد وحقول التسليم",
        all(x in html for x in ('id="newcard"', 'id="iname"', 'id="iqty"', 'id="osector"', 'id="oqty"')), True)
    chk("فيها تاب المخزن", 'href="store.html"' in html, True)
finally:
    cleanup()

chk("التنضيف: مفيش أصناف اختبار فاضلة",
    not any(str(i.get("name") or "").startswith("صنف اختبار") for i in store()[0]), len(store()[0]))

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
