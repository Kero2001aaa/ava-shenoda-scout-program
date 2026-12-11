"""محرك الشارات: الحساب من الأوزان اللي في القاعدة، درجة الاجتياز متغيرة، وتغيير الوزن بيغيّر النتيجة."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

NAME = "فحص شارة محرك"
SEC = "كشافة"


def cleanup():
    sql("delete from badge_att where badge_id in (select id from badge_def where name = '%s')" % NAME)
    sql("delete from badge_raw where badge_id in (select id from badge_def where name = '%s')" % NAME)
    sql("delete from badge_weight where badge_id in (select id from badge_def where name = '%s')" % NAME)
    sql("delete from badge_def where name = '%s'" % NAME)


def run():
    cleanup()
    base_def = sql("select count(*) from badge_def")
    base_w = sql("select count(*) from badge_weight")
    ids = [int(x) for x in (sql("select id from members where sector = 'كشافة' order by id limit 2") or "").split()]
    check("فيه فردين للفحص", len(ids) == 2, ids)
    m1, m2 = ids[0], ids[1]

    st, sv = api("/api/badges2", "POST", {"op": "save_badge", "name": NAME, "sector": SEC, "pass_mark": 60})
    bid = sv.get("id")
    check("الشارة اتعملت بأوزانها الستة", st == 200 and bid and sql("select count(*) from badge_weight where badge_id = %d" % bid) == "6", (st, bid))

    st, ls = api("/api/badges2", "POST", {"op": "list"})
    mine = [x for x in (ls.get("badges") or []) if x.get("id") == bid]
    w = {x["component"]: (x["weight"], x["max_raw"]) for x in (mine[0]["weights"] if mine else [])}
    check("الأوزان زي المرجع 15/10/10/10/35/20", w.get("attendance") == (15, 40) and w.get("submission") == (10, 40) and w.get("discussion") == (10, 40) and w.get("memorisation") == (10, 40) and w.get("practical") == (35, 50) and w.get("exam") == (20, 100), w)

    # فرد كامل الدرجات: ٤ أيام × (٥ حضور + ٥ تفاعل) = ٤٠، والباقي أعلى درجة خام
    st, r1 = api("/api/badges2", "POST", {"op": "score_save", "badge_id": bid, "member_id": m1,
        "days": [{"present": 5, "interact": 5}] * 4, "submission": 40, "discussion": 40, "memorisation": 40, "practical": 50, "exam": 100})
    check("درجات كاملة = ١٠٠ وإجتاز", st == 200 and r1.get("total") == 100 and r1.get("passed") is True and r1.get("verdict") == "إجتاز", (r1.get("total"), r1.get("verdict")))

    # فرد متوسط: نفس معادلة المرجع بالحرف
    # الحضور 40×15/40=15 · التسليم 25×10/40=6.25 · المناقشة 30×10/40=7.5 · الحفظ 20×10/40=5
    # العملي 40×35/50=28 · الامتحان 71×20/100=14.2  → 75.95
    st, r2 = api("/api/badges2", "POST", {"op": "score_save", "badge_id": bid, "member_id": m2,
        "days": [{"present": 5, "interact": 5}] * 4, "submission": 25, "discussion": 30, "memorisation": 20, "practical": 40, "exam": 71})
    got = {x["component"]: x["got"] for x in (r2.get("parts") or [])}
    check("كل مكوّن مطابق لمعادلة المرجع", got == {"attendance": 15.0, "submission": 6.25, "discussion": 7.5, "memorisation": 5.0, "practical": 28.0, "exam": 14.2}, got)
    check("الاجمالي 75.95 وإجتاز على ٦٠", r2.get("total") == 75.95 and r2.get("passed") is True, (r2.get("total"), r2.get("pass_mark")))

    # درجة الاجتياز متغيرة: ٨٠ بتقلب النتيجة
    st, sp = api("/api/badges2", "POST", {"op": "set_pass", "badge_id": bid, "pass_mark": 80})
    st, e2 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    st, e1 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m1})
    check("لما الاجتياز بقى ٨٠: 75.95 رسب و١٠٠ نجح", e2.get("passed") is False and e2.get("verdict") == "لم يجتز" and e1.get("passed") is True, (e2.get("total"), e2.get("pass_mark"), e2.get("verdict")))

    # تغيير وزن في القاعدة بيغيّر النتيجة من غير أي كود (مع الحفاظ على مجموع ١٠٠)
    st, sw = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 20}, {"component": "exam", "weight": 35}]})
    st, e3 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    # العملي 40×20/50=16 بدل 28، والامتحان 71×35/100=24.85 بدل 14.2 → الاجمالي 74.6
    got3 = {x["component"]: x["got"] for x in (e3.get("parts") or [])}
    check("تغيير الأوزان في القاعدة بيغيّر النتيجة", st == 200 and got3.get("practical") == 16.0 and got3.get("exam") == 24.85 and e3.get("total") == 74.6, (st, got3.get("practical"), got3.get("exam"), e3.get("total")))
    st, sp2 = api("/api/badges2", "POST", {"op": "set_pass", "badge_id": bid, "pass_mark": 60})
    st, e4 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    check("رجوع الاجتياز لـ٦٠: 74.6 إجتاز", e4.get("passed") is True, (e4.get("total"), e4.get("pass_mark")))
    st, sw0 = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 35}, {"component": "exam", "weight": 20}]})

    # إسقاط مكوّن: نشيل الامتحان ونوزّع الـ٢٠ على العملي
    st, sw2 = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 55}, {"component": "exam", "active": False}]})
    st2, e5 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    got5 = {x["component"]: x["got"] for x in (e5.get("parts") or [])}
    # الحضور 15 · التسليم 6.25 · المناقشة 7.5 · الحفظ 5 · العملي 40×55/50=44  → 77.75 (ومفيش امتحان خالص)
    check("إسقاط الامتحان وتوزيع الـ٢٠ على العملي", st == 200 and "exam" not in got5 and got5.get("practical") == 44.0 and e5.get("total") == 77.75, (st, got5, e5.get("total")))
    check("مجموع الأوزان الشغالة ١٠٠", e5.get("active_total_weight") == 100, e5.get("active_total_weight"))

    # محاولة حفظ على ٨٠ مرفوضة بالفرق
    st, bad1 = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 35}]})
    check("حفظ على ٨٠ مرفوض وبيقول ناقص ٢٠", st == 400 and "ناقص 20" in str(bad1.get("error")), (st, bad1.get("error")))
    st, bad2 = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 60}]})
    check("حفظ على ١٠٥ مرفوض وبيقول زيادة ٥", st == 400 and "زيادة 5" in str(bad2.get("error")), (st, bad2.get("error")))
    st, ok5 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    check("الرفض ما غيّرش أي وزن", ok5.get("total") == 77.75, ok5.get("total"))

    # عدد مرات الحضور من ٤ لـ٦
    st, sw3 = api("/api/badges2", "POST", {"op": "save_weights", "badge_id": bid,
        "weights": [{"component": "practical", "weight": 55}], "days": 6})
    st3, e6 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    got6 = {x["component"]: x["got"] for x in (e6.get("parts") or [])}
    # الحضور 40×15/60 = 10 بدل 15 → الاجمالي 77.75 - 5 = 72.75
    check("زيادة مرات الحضور لـ٦ غيّرت درجة الحضور", st == 200 and e6.get("badge", {}).get("days") == 6 and got6.get("attendance") == 10.0 and e6.get("total") == 72.75, (e6.get("badge", {}).get("days"), got6.get("attendance"), e6.get("total")))

    # نفس الفرد لما يتعاد حسابه بنفس البيانات = نفس النتيجة
    st, e7 = api("/api/badges2", "POST", {"op": "eval", "badge_id": bid, "member_id": m2})
    check("إعادة الحساب بنفس البيانات = نفس النتيجة", e7.get("total") == e6.get("total") and e7.get("parts") == e6.get("parts"), (e7.get("total"), e6.get("total")))

    # الكشف بيقرا من القاعدة
    st, rs = api("/api/badges2", "POST", {"op": "roster", "badge_id": bid})
    check("كشف الشارة بيرجع أفراد القطاع", st == 200 and (rs.get("rows") or []) and rs.get("badge", {}).get("sector") == SEC, (st, len(rs.get("rows") or [])))

    cleanup()
    check("التنضيف رجّع جداول الشارات زي الأول", sql("select count(*) from badge_def") == base_def and sql("select count(*) from badge_weight") == base_w and sql("select count(*) from badge_att") == "0" and sql("select count(*) from badge_raw") == "0", (sql("select count(*) from badge_def"), base_def, sql("select count(*) from badge_weight"), base_w))
    check("عدد الأفراد ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
