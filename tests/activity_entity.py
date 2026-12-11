"""كيان النشاط: إنشاء، متاح لهم بمعاينة، سعة وقائمة انتظار، استثناء، دفع، إغلاق."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

ACT = None


def cleanup():
    sql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (select id from act_activity where name like 'فحص نشاط%'))")
    sql("delete from act_reg where activity_id in (select id from act_activity where name like 'فحص نشاط%')")
    sql("delete from act_price where activity_id in (select id from act_activity where name like 'فحص نشاط%')")
    sql("delete from act_plan where activity_id in (select id from act_activity where name like 'فحص نشاط%')")
    sql("delete from act_audience where activity_id in (select id from act_activity where name like 'فحص نشاط%')")
    sql("delete from act_activity where name like 'فحص نشاط%'")
    sql("delete from rel_cash where note like '%دفعة نشاط — إيصال A-%'")


def run():
    cleanup()
    ids = [int(x) for x in (sql("select id from members where sector = 'كشافة' order by id limit 5") or "").split()]
    check("عندنا أفراد للفحص", len(ids) == 5, len(ids))

    st, pv = api("/api/act2", "POST", {"op": "audience_preview", "filter": {"sector": "كشافة"}})
    nk = int(sql("select count(*) from members where sector = 'كشافة'") or 0)
    check("معاينة المتاح لهم بالقطاع", st == 200 and pv.get("matched") == nk, (pv.get("matched"), nk))

    st, sv = api("/api/act2", "POST", {"op": "save", "name": "فحص نشاط رحلة", "kind": "رحلة", "year_label": "2026",
                                       "place": "المكان", "starts": "2027-02-01", "ends": "2027-02-03",
                                       "reg_deadline": "2027-01-20", "pay_deadline": "2027-01-25",
                                       "capacity": 3, "waitlist": True, "cash_book_id": "general",
                                       "prices": [{"name": "عادي", "price": 200}, {"name": "أخوة", "price": 150}],
                                       "plan": [{"mode": "full"}, {"mode": "deposit", "deposit": 50, "balance_due": "2027-01-25"}],
                                       "audience": {"sector": "كشافة"}})
    act = sv.get("activity") or {}
    check("النشاط اتعمل بكل تفاصيله", st == 200 and act.get("name") == "فحص نشاط رحلة" and len(act.get("prices") or []) == 2 and len(act.get("plan") or []) == 2 and act.get("capacity") == 3, (st, act.get("prices"), act.get("plan")))
    aid = act.get("id")

    st, rg = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": ids})
    check("تسجيل ٥ على سعة ٣: ٣ مسجل و٢ انتظار", st == 200 and rg.get("registered") == 3 and rg.get("waitlist") == 2, (rg.get("registered"), rg.get("waitlist")))
    check("مطلوب كل مسجل = سعر الفئة الأولى", sql("select count(*) from act_reg where activity_id = %d and amount_due = 200 and status = 'registered'" % aid) == "3", sql("select count(*) from act_reg where activity_id = %d and amount_due = 200 and status = 'registered'" % aid))

    st, ex = api("/api/act2", "POST", {"op": "exempt", "activity_id": aid, "member_id": ids[0], "exempt": True, "reason": "سبب فحص"})
    check("استثناء فرد في النشاط بيخلي مطلوبه صفر", st == 200 and sql("select amount_due from act_reg where activity_id = %d and member_id = %d" % (aid, ids[0])) == "0", sql("select amount_due from act_reg where activity_id = %d and member_id = %d" % (aid, ids[0])))
    check("عدد المستثنين في النشاط = ١", (ex.get("activity") or {}).get("counts", {}).get("exempt") == 1, (ex.get("activity") or {}).get("counts"))

    st, p1 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": ids[1], "amount": 50})
    check("دفعة عربون اتسجلت بإيصال", st == 200 and str(p1.get("receipt", "")).startswith("A-"), p1.get("receipt"))
    check("الدفعة دخلت الخزنة", sql("select count(*) from rel_cash where note like '%' || '%s' || '%'" % p1.get("receipt")) == "1", sql("select count(*) from rel_cash where note like '%' || '%s' || '%'" % p1.get("receipt")))
    st, p2 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": ids[1], "amount": 200})
    check("دفعة أكبر من الباقي مرفوضة", st == 409, st)
    st, p3 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": ids[1], "amount": 150})
    check("سداد الباقي تماماً", st == 200, st)

    st, un = api("/api/act2", "POST", {"op": "unregister", "activity_id": aid, "member_id": ids[1]})
    check("الانسحاب بيرفع أول واحد من قائمة الانتظار", st == 200 and sql("select count(*) from act_reg where activity_id = %d and status = 'registered'" % aid) == "2" and sql("select count(*) from act_reg where activity_id = %d and status = 'waitlist'" % aid) == "1", (sql("select count(*) from act_reg where activity_id = %d and status='registered'" % aid), sql("select count(*) from act_reg where activity_id = %d and status='waitlist'" % aid)))

    st, cl = api("/api/act2", "POST", {"op": "close", "id": aid})
    st2, rg2 = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [ids[4]]})
    check("بعد الإغلاق التسجيل مرفوض", st2 == 409, (st2, rg2))

    st, det = api("/api/act2?activity=%d" % aid, "GET")
    c = (det.get("activity") or {}).get("counts") or {}
    check("ملخص النشاط متسق", c.get("registered") == 2 and c.get("waitlist") == 1 and c.get("exempt") == 1, c)

    cleanup()
    check("التنضيف رجّع كل حاجة", sql("select count(*) from act_activity where name like 'فحص نشاط%'") == "0", sql("select count(*) from act_activity where name like 'فحص نشاط%'"))
    print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
    raise SystemExit(0 if C.F == 0 else 1)


run()
