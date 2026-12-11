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
    rcpt = p1.get("receipt") or ""
    n_cash = sql("select count(*) from rel_cash where note like " + "'%" + rcpt + "%'")
    check("الدفعة دخلت الخزنة", n_cash == "1", n_cash)
    st, p2 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": ids[1], "amount": 200})
    check("دفعة أكبر من الباقي مرفوضة", st == 409, st)
    st, p3 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": ids[1], "amount": 150})
    check("سداد الباقي تماماً", st == 200, st)

    st, un = api("/api/act2", "POST", {"op": "unregister", "activity_id": aid, "member_id": ids[1]})
    reg_after = sql("select count(*) from act_reg where activity_id = %d and status = 'registered'" % aid)
    wait_after = sql("select count(*) from act_reg where activity_id = %d and status = 'waitlist'" % aid)
    check("الانسحاب بيرفع أول واحد من قائمة الانتظار (٣ مسجل · ١ انتظار)", st == 200 and reg_after == "3" and wait_after == "1", (reg_after, wait_after))
    check("دفعة المنسحب ما اتمسحتش — الصف بقى ملغي", sql("select count(*) from act_reg where activity_id = %d and member_id = %d and status = 'cancelled'" % (aid, ids[1])) == "1" and sql("select count(*) from act_pay p join act_reg r on r.id = p.reg_id where r.activity_id = %d and r.member_id = %d" % (aid, ids[1])) == "2", sql("select count(*) from act_pay p join act_reg r on r.id = p.reg_id where r.activity_id = %d and r.member_id = %d" % (aid, ids[1])))

    st, cl = api("/api/act2", "POST", {"op": "close", "id": aid})
    st2, rg2 = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [ids[4]]})
    check("بعد الإغلاق التسجيل مرفوض", st2 == 409, (st2, rg2))

    st, det = api("/api/act2?activity=%d" % aid, "GET")
    c = (det.get("activity") or {}).get("counts") or {}
    check("ملخص النشاط متسق", c.get("registered") == 3 and c.get("waitlist") == 1 and c.get("exempt") == 1, c)

    check("الملغي مش محسوب مسجل", c.get("cancelled") == 1, c.get("cancelled"))

    # موعد تسجيل انتهى
    st, sv2 = api("/api/act2", "POST", {"op": "save", "name": "فحص نشاط منتهي", "year_label": "2026",
                                        "reg_deadline": "2020-01-01", "capacity": 5, "audience": {"sector": "كشافة"}})
    aid2 = (sv2.get("activity") or {}).get("id")
    st, rg3 = api("/api/act2", "POST", {"op": "register", "activity_id": aid2, "member_ids": [ids[4]]})
    check("بعد موعد التسجيل التسجيل مرفوض", st == 409, (st, rg3))

    # ربط الحضور
    mk = sql("select coalesce(max(id),0) + 1 from lk_meeting")
    sql("insert into lk_meeting (id, sector, meeting_date, name) values (%s, 'كشافة', '2027-02-02', 'فحص نشاط اجتماع')" % mk)
    st, ml = api("/api/act2", "POST", {"op": "meeting_link", "activity_id": aid, "meeting_id": int(mk)})
    check("الاجتماع اتربط بالنشاط", st == 200 and sql("select activity_id from lk_meeting where id = %s" % mk) == str(aid), (st, sql("select activity_id from lk_meeting where id = %s" % mk)))
    st, sh = api("/api/act2", "POST", {"op": "attendance_sheet", "activity_id": aid, "meeting_id": int(mk)})
    check("كشف حضور النشاط فيه المسجلين والانتظار", st == 200 and len(sh.get("rows") or []) == 4 and len(sh.get("meetings") or []) == 1, (len(sh.get("rows") or []), len(sh.get("meetings") or [])))
    sql("delete from lk_meeting where name = 'فحص نشاط اجتماع'")

    cleanup()
    check("التنضيف رجّع كل حاجة", sql("select count(*) from act_activity where name like 'فحص نشاط%'") == "0", sql("select count(*) from act_activity where name like 'فحص نشاط%'"))
    print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
    raise SystemExit(0 if C.F == 0 else 1)


run()
