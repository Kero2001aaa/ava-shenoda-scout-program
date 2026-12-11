"""المخزن والعهدة: صنف، خروج، رجوع فوري، رجوع محتاج اعتماد، صلاحية الاعتماد، صور التسليم والرجوع."""
import sys, os, json, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

NAME = "فحص صنف مخزن"
NAME2 = "فحص صنف معتمد"
LEAD_TOK = "leadstoretest0000000000000000000000001"
PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="


def api_as(tok, path, method="GET", body=None):
    req = urllib.request.Request(C.BASE + path, method=method,
        headers={"x-scout-session": tok, "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def cleanup():
    sql("delete from store_photo where custody_id in (select id from rel_custody where item_id in (select id from lk_item where name like 'فحص صنف%'))")
    sql("delete from rel_custody where item_id in (select id from lk_item where name like 'فحص صنف%')")
    sql("delete from rel_custody where item in (select name from lk_item where name like 'فحص صنف%')")
    sql("delete from lk_item where name like 'فحص صنف%'")
    sql("delete from store_photo where custody_id not in (select id from rel_custody)")
    sql("delete from sessions where token = '%s'" % LEAD_TOK)


def items(res):
    return {x["name"]: x for x in (res.get("items") or [])}


def moves(res):
    return res.get("moves") or []


def run():
    cleanup()
    base_item = sql("select count(*) from lk_item")
    base_cust = sql("select count(*) from rel_custody")
    mid = int(sql("select id from members where sector = 'كشافة' order by id limit 1") or 0)
    lead_uid = sql("select id from users where username = 'demo_lead'")
    check("فيه فرد للفحص وفيه حساب بدون صلاحية اعتماد", mid > 0 and lead_uid != "", (mid, lead_uid))
    sql("insert into sessions (token, uid, ts, temp, code_key) values ('%s', '%s', now(), false, '')" % (LEAD_TOK, lead_uid))

    st, r1 = api("/api/store", "POST", {"op": "item.add", "name": NAME, "qty": 5, "type": "بيرجع", "unit": "قطعة", "place": "مخزن أ", "min_alert": 2})
    it = items(r1).get(NAME) or {}
    check("صنف جديد ٥ متاح ٥ بالحقول الجديدة", st == 200 and it.get("qty") == 5 and it.get("available") == 5 and it.get("unit") == "قطعة" and it.get("place") == "مخزن أ" and it.get("min_alert") == 2, it)
    check("الصنف الجديد مش محتاج اعتماد", it.get("needs_approval") is False, it.get("needs_approval"))

    st, r2 = api("/api/store", "POST", {"op": "out", "id": it.get("id"), "qty": 3, "member_id": mid, "activity": "فحص", "photo": {"mime": "image/png", "data": PNG}})
    o1 = [m for m in moves(r2) if m.get("direction") == "خروج" and m.get("itemId") == it.get("id")][0]
    check("خروج ٣: متاح ٢ وصورة تسليم متخزنة", st == 200 and items(r2).get(NAME, {}).get("available") == 2 and str(o1.get("photoOut", "")).isdigit(), (items(r2).get(NAME), o1.get("photoOut")))
    st, ph1 = api("/api/store", "POST", {"op": "photo_get", "photo_id": int(o1.get("photoOut") or 0)})
    check("صورة التسليم بتترجع من سجل العهدة", st == 200 and (ph1.get("photo") or {}).get("data") == PNG and (ph1.get("photo") or {}).get("custody_id") == o1.get("id"), (st, (ph1.get("photo") or {}).get("kind")))

    st, r3 = api("/api/store", "POST", {"op": "out", "id": it.get("id"), "qty": 4, "member_id": mid})
    check("خروج أكبر من المتاح مرفوض", st == 409, st)

    st, r4 = api("/api/store", "POST", {"op": "return", "moveId": o1.get("id"), "qty": 2, "condition": "سليم", "photo": {"mime": "image/png", "data": PNG}})
    ret1 = [m for m in moves(r4) if m.get("direction") == "رجوع" and m.get("outId") == o1.get("id")][0]
    o1b = [m for m in moves(r4) if m.get("id") == o1.get("id")][0]
    check("صنف مش محتاج اعتماد: الرجوع اتنفذ فوراً", st == 200 and ret1.get("state") == "رجوع سليم" and o1b.get("remaining") == 1 and items(r4).get(NAME, {}).get("available") == 4, (ret1.get("state"), o1b.get("remaining")))
    check("صورة الرجوع متخزنة على سجل العهدة", str(ret1.get("photoIn", "")).isdigit(), ret1.get("photoIn"))
    st, p2 = api("/api/store", "POST", {"op": "photo_get", "photo_id": int(ret1.get("photoIn") or 0)})
    check("صورة الرجوع بتترجع صح", st == 200 and (p2.get("photo") or {}).get("data") == PNG, st)

    st, r5 = api("/api/store", "POST", {"op": "return", "moveId": o1.get("id"), "qty": 1, "condition": "سليم"})
    o1c = [m for m in moves(r5) if m.get("id") == o1.get("id")][0]
    check("رجوع كامل: الحالة رجوع سليم والمتاح ٥", o1c.get("state") == "رجوع سليم" and items(r5).get(NAME, {}).get("available") == 5, (o1c.get("state"), items(r5).get(NAME)))

    # صنف محتاج اعتماد
    st, r6 = api("/api/store", "POST", {"op": "item.add", "name": NAME2, "qty": 4, "type": "بيرجع", "needs_approval": True})
    it2 = items(r6).get(NAME2) or {}
    check("صنف بعلم «يحتاج اعتماد عند الإرجاع»", st == 200 and it2.get("needs_approval") is True, it2.get("needs_approval"))
    st, r7 = api("/api/store", "POST", {"op": "out", "id": it2.get("id"), "qty": 2, "member_id": mid, "photo": {"mime": "image/png", "data": PNG}})
    o2 = [m for m in moves(r7) if m.get("direction") == "خروج" and m.get("itemId") == it2.get("id")][0]
    check("الخروج نفسه مش محتاج اعتماد", st == 200 and o2.get("state") == "عهدة", o2.get("state"))
    st, r8 = api("/api/store", "POST", {"op": "return", "moveId": o2.get("id"), "qty": 2, "condition": "سليم", "photo": {"mime": "image/png", "data": PNG}})
    pend = [m for m in moves(r8) if m.get("direction") == "رجوع" and m.get("outId") == o2.get("id")][0]
    o2b = [m for m in moves(r8) if m.get("id") == o2.get("id")][0]
    check("صنف محتاج اعتماد: الرجوع واقف مستني موافقة والعهدة لسه مفتوحة", st == 200 and pend.get("state") == "مستني موافقة" and o2b.get("state") == "عهدة" and o2b.get("remaining") == 2, (pend.get("state"), o2b.get("state"), o2b.get("remaining")))

    st, r9 = api_as(LEAD_TOK, "/api/store", "POST", {"op": "approve", "moveId": pend.get("id")})
    check("حساب بدون صلاحية الاعتماد ما يقدرش يعتمد", st == 403, (st, r9.get("error")))
    st, r10 = api_as(LEAD_TOK, "/api/store", "POST", {"op": "item.edit", "id": it.get("id"), "needs_approval": True})
    check("حساب بدون صلاحية ما يقدرش يعلّم صنف بالاعتماد", st == 403, (st, r10.get("error")))
    st, r11 = api("/api/store", "POST", {"op": "approve", "moveId": pend.get("id")})
    o2c = [m for m in moves(r11) if m.get("id") == o2.get("id")][0]
    check("بعد الاعتماد: العهدة اتقفلت رجوع سليم", st == 200 and o2c.get("state") == "رجوع سليم" and o2c.get("remaining") == 0, (st, o2c.get("state")))

    # صندوق الاعتماد: طلب جديد على صنف معلّم، ثم رفض بسبب
    st, r12a = api("/api/store", "POST", {"op": "out", "id": it2.get("id"), "qty": 1, "member_id": mid, "photo": {"mime": "image/png", "data": PNG}})
    o3 = [m for m in moves(r12a) if m.get("direction") == "خروج" and m.get("itemId") == it2.get("id") and m.get("state") == "عهدة"][0]
    st, r12b = api("/api/store", "POST", {"op": "return", "moveId": o3.get("id"), "qty": 1, "condition": "سليم", "photo": {"mime": "image/png", "data": PNG}})
    pend3 = [m for m in moves(r12b) if m.get("direction") == "رجوع" and m.get("outId") == o3.get("id")][0]
    st, ib = api("/api/store", "POST", {"op": "inbox"})
    rowIb = [x for x in (ib.get("pending") or []) if x.get("id") == pend3.get("id")]
    check("صندوق مستنية موافقتي فيه الطلب بصورته", st == 200 and len(rowIb) == 1 and rowIb[0].get("item") == NAME2 and rowIb[0].get("qty") == 1 and str(rowIb[0].get("photo", "")).isdigit(), (st, ib.get("count"), rowIb[:1]))
    st, ib2 = api_as(LEAD_TOK, "/api/store", "POST", {"op": "inbox"})
    check("صندوق الاعتماد مقفول على اللي معندوش الصلاحية", st == 403, st)
    st, sd = api("/api/store", "POST", {"op": "sent"})
    mine = [x for x in (sd.get("sent") or []) if x.get("id") == pend3.get("id")]
    check("صندوق اللي بعتّه بيوري الطلب حالته مستنية", st == 200 and len(mine) == 1 and mine[0].get("state") == "مستني موافقة", (st, mine[:1]))
    st, rj0 = api("/api/store", "POST", {"op": "reject", "moveId": pend3.get("id")})
    check("رفض بدون سبب مرفوض", st == 400, st)
    st, rj = api("/api/store", "POST", {"op": "reject", "moveId": pend3.get("id"), "reason": "الكمية مش مطابقة"})
    rej = [m for m in moves(rj) if m.get("id") == pend3.get("id")][0]
    o3b = [m for m in moves(rj) if m.get("id") == o3.get("id")][0]
    check("الرفض بيتسجل بسبب ومين وامتى والعهدة تفضل مفتوحة", st == 200 and rej.get("state") == "مرفوض" and rej.get("rejectReason") == "الكمية مش مطابقة" and rej.get("decidedBy") != "" and rej.get("decidedAt") != "" and o3b.get("state") == "عهدة", (rej.get("state"), rej.get("decidedBy"), o3b.get("state")))
    st, ib3 = api("/api/store", "POST", {"op": "inbox"})
    check("بعد الرفض الطلب خرج من صندوق الانتظار", all(x.get("id") != pend3.get("id") for x in (ib3.get("pending") or [])), ib3.get("count"))
    st, sd2 = api("/api/store", "POST", {"op": "sent"})
    mine2 = [x for x in (sd2.get("sent") or []) if x.get("id") == pend3.get("id")][0]
    check("اللي بعتّه بيوري مرفوض والسبب", mine2.get("state") == "مرفوض" and mine2.get("reason") == "الكمية مش مطابقة", (mine2.get("state"), mine2.get("reason")))
    # إرجاع تاني بعد الرفض، والاعتماد
    st, r12c = api("/api/store", "POST", {"op": "return", "moveId": o3.get("id"), "qty": 1, "condition": "سليم"})
    pend4 = [m for m in moves(r12c) if m.get("direction") == "رجوع" and m.get("outId") == o3.get("id") and m.get("state") == "مستني موافقة"][0]
    st, r12d = api("/api/store", "POST", {"op": "approve", "moveId": pend4.get("id")})
    o3c = [m for m in moves(r12d) if m.get("id") == o3.get("id")][0]
    check("اعتماد الطلب التاني بيقفل العهدة", st == 200 and o3c.get("state") == "رجوع سليم", (st, o3c.get("state")))

    st, r12 = api("/api/store", "POST", {"op": "item.del", "id": it2.get("id")})
    check("حذف صنف بعد إقفال عهدته مسموح", st == 200, st)

    cleanup()
    check("التنضيف رجّع الجداول زي الأول", sql("select count(*) from lk_item") == base_item and sql("select count(*) from rel_custody") == base_cust and sql("select count(*) from store_photo") == "0", (sql("select count(*) from lk_item"), base_item, sql("select count(*) from rel_custody"), base_cust, sql("select count(*) from store_photo")))
    check("عدد الأفراد ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))
    check("مفيش صفوف مخزن في kv", sql("select count(*) from kv where k in ('store_items','store_moves')") == "0", "0")


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
