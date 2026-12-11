"""المخزن والعهدة على الجداول: خروج، رجوع سليم، رجوع جزئي، تأخير، رصيد، منع الحذف."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

NAME = "فحص صنف مخزن"


def cleanup():
    sql("delete from rel_custody where item_id in (select id from lk_item where name like 'فحص صنف%')")
    sql("delete from rel_custody where item in (select name from lk_item where name like 'فحص صنف%')")
    sql("delete from lk_item where name like 'فحص صنف%'")


def items(res):
    return {x["name"]: x for x in (res.get("items") or [])}


def moves(res):
    return res.get("moves") or []


def run():
    cleanup()
    base_item = sql("select count(*) from lk_item")
    base_cust = sql("select count(*) from rel_custody")
    mid = int(sql("select id from members where sector = 'كشافة' order by id limit 1") or 0)
    check("فيه فرد للفحص", mid > 0, mid)

    st, r1 = api("/api/store", "POST", {"op": "item.add", "name": NAME, "qty": 5, "type": "بيرجع"})
    it = items(r1).get(NAME) or {}
    check("صنف جديد ٥ متاح ٥", st == 200 and it.get("qty") == 5 and it.get("available") == 5, (st, r1.get("items"), r1.get("error")))

    st, r2 = api("/api/store", "POST", {"op": "out", "id": it.get("id"), "qty": 3, "member_id": mid, "activity": "فحص"})
    mv = [m for m in moves(r2) if m.get("direction") == "خروج" and m.get("itemId") == it.get("id")]
    o1 = mv[0] if mv else {}
    check("خروج ٣: متاح بقى ٢", st == 200 and items(r2).get(NAME, {}).get("available") == 2, items(r2).get(NAME))
    check("العهدة مربوطة بالفرد والقطاع", o1.get("memberId") == mid and o1.get("sector") == "كشافة", (o1.get("memberId"), o1.get("sector")))

    st, r3 = api("/api/store", "POST", {"op": "out", "id": it.get("id"), "qty": 4, "member_id": mid})
    check("خروج أكبر من المتاح مرفوض", st == 409, st)

    st, r4 = api("/api/store", "POST", {"op": "return", "moveId": o1.get("id"), "qty": 2, "condition": "سليم", "note": "فحص"})
    pend = [m for m in moves(r4) if m.get("direction") == "رجوع" and m.get("outId") == o1.get("id")]
    check("رجوع ٢ مسجل كطلب", st == 200 and len(pend) == 1 and pend[0].get("qty") == 2, (st, len(pend)))
    st, r5 = api("/api/store", "POST", {"op": "approve", "moveId": pend[0].get("id") if pend else 0})
    o1b = [m for m in moves(r5) if m.get("id") == o1.get("id")][0]
    check("بعد اعتماد الرجوع: الباقي ١ والمتاح ٤", st == 200 and o1b.get("remaining") == 1 and items(r5).get(NAME, {}).get("available") == 4, (o1b.get("remaining"), items(r5).get(NAME)))
    check("العهدة لسه مفتوحة بعد الرجوع الجزئي", o1b.get("state") == "عهدة", o1b.get("state"))

    st, r6 = api("/api/store", "POST", {"op": "return", "moveId": o1.get("id"), "qty": 5})
    check("رجوع أكبر من الباقي مرفوض", st == 409, st)
    st, r7 = api("/api/store", "POST", {"op": "return", "moveId": o1.get("id"), "qty": 1, "condition": "سليم"})
    p2 = [m for m in moves(r7) if m.get("direction") == "رجوع" and m.get("state") == "مستني موافقة"]
    st, r8 = api("/api/store", "POST", {"op": "approve", "moveId": p2[0].get("id") if p2 else 0})
    o1c = [m for m in moves(r8) if m.get("id") == o1.get("id")][0]
    check("رجوع كامل: الحالة رجوع سليم والمتاح ٥", o1c.get("state") == "رجوع سليم" and items(r8).get(NAME, {}).get("available") == 5, (o1c.get("state"), items(r8).get(NAME)))

    st, r9 = api("/api/store", "POST", {"op": "out", "id": it.get("id"), "qty": 2, "member_id": mid})
    late = [m for m in moves(r9) if m.get("direction") == "خروج" and m.get("state") == "عهدة"][0]
    sql("update rel_custody set ts = now() - interval '30 days' where id = %d" % late.get("id"))
    st, r10 = api("/api/store", "GET")
    lb = [m for m in moves(r10) if m.get("id") == late.get("id")][0]
    check("تأخير العهدة بيظهر بعد المهلة (٣٠ يوم > مهلة الإعدادات)", lb.get("overdue") is True and lb.get("daysOut") >= 30 and lb.get("daysOut") >= r10.get("days"), (lb.get("overdue"), lb.get("daysOut"), r10.get("days")))

    st, r11 = api("/api/store", "POST", {"op": "item.del", "id": it.get("id")})
    check("حذف صنف عليه عهدة مفتوحة مرفوض", st == 400, st)

    st, r12 = api("/api/store", "POST", {"op": "return", "moveId": late.get("id"), "qty": 2, "condition": "ناقص", "note": "فحص نقص"})
    p3 = [m for m in moves(r12) if m.get("direction") == "رجوع" and m.get("state") == "مستني موافقة"]
    st, r13 = api("/api/store", "POST", {"op": "approve", "moveId": p3[0].get("id") if p3 else 0})
    o2 = [m for m in moves(r13) if m.get("id") == late.get("id")][0]
    check("رجوع ناقص: الحالة رجوع ناقص", o2.get("state") == "رجوع ناقص", o2.get("state"))
    st, r14 = api("/api/store", "POST", {"op": "item.del", "id": it.get("id")})
    check("بعد استلام العهدة الحذف بقى مسموح", st == 200, st)

    st, r15 = api("/api/store", "POST", {"op": "item.add", "name": NAME + " مستهلك", "qty": 2, "type": "مستهلك"})
    it2 = items(r15).get(NAME + " مستهلك") or {}
    st, r16 = api("/api/store", "POST", {"op": "out", "id": it2.get("id"), "qty": 2, "member_id": mid})
    it2b = items(r16).get(NAME + " مستهلك") or {}
    check("المستهلك بيخصم من الرصيد (٢ → ٠) ومايتحسبش عهدة", st == 200 and it2b.get("qty") == 0 and it2b.get("available") == 0 and it2b.get("out_net") == 0, it2b)
    api("/api/store", "POST", {"op": "item.del", "id": it2.get("id")})

    cleanup()
    check("التنضيف رجّع الجداول زي الأول", sql("select count(*) from lk_item") == base_item and sql("select count(*) from rel_custody") == base_cust, (sql("select count(*) from lk_item"), base_item, sql("select count(*) from rel_custody"), base_cust))
    check("عدد الأفراد ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))
    check("مفيش صفوف مخزن في kv", sql("select count(*) from kv where k in ('store_items','store_moves')") == "0", sql("select count(*) from kv where k in ('store_items','store_moves')"))


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
