"""وحدات النشاط: اختيارية، تتعطّل ببياناتها، والنشاط المقفول مرفوض فيه أي تعديل."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check


def cleanup():
    sql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (select id from act_activity where name like 'فحص وحدات%'))")
    sql("delete from act_reg where activity_id in (select id from act_activity where name like 'فحص وحدات%')")
    sql("delete from act_price where activity_id in (select id from act_activity where name like 'فحص وحدات%')")
    sql("delete from act_plan where activity_id in (select id from act_activity where name like 'فحص وحدات%')")
    sql("delete from act_audience where activity_id in (select id from act_activity where name like 'فحص وحدات%')")
    sql("delete from act_module where activity_id in (select id from act_activity where name like 'فحص وحدات%')")
    sql("delete from act_activity where name like 'فحص وحدات%'")
    sql("delete from act_module where activity_id not in (select id from act_activity)")


def mods(res):
    return {x["module"]: x["enabled"] for x in ((res.get("activity") or {}).get("modules") or [])}


def run():
    cleanup()
    st, sv = api("/api/act2", "POST", {"op": "save", "name": "فحص وحدات النشاط", "year_label": "2026", "capacity": 10,
                                       "modules": ["attendance", "registration", "payment"], "audience": {"sector": "كشافة"},
                                       "prices": [{"name": "عادي", "price": 100}], "plan": [{"mode": "full"}]})
    aid = (sv.get("activity") or {}).get("id")
    m = mods(sv)
    check("الوحدات المختارة بس هي اللي موجودة", st == 200 and aid and m == {"attendance": True, "registration": True, "payment": True}, (st, m))

    st, rg = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [int(sql("select id from members where sector='كشافة' order by id limit 1"))]})
    regs_before = sql("select count(*) from act_reg where activity_id = %d" % aid)
    prices_before = sql("select count(*) from act_price where activity_id = %d" % aid)
    check("فيه بيانات مسجلة في وحدتين", regs_before == "1" and prices_before == "1", (regs_before, prices_before))

    st, off = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": False})
    m2 = mods(off)
    check("تعطيل وحدة: بقت مخفية", st == 200 and m2.get("registration") is False and m2.get("attendance") is True, (st, m2))
    check("بيانات الوحدة المعطّلة ما اتمسحتش", sql("select count(*) from act_reg where activity_id = %d" % aid) == "1" and sql("select count(*) from act_price where activity_id = %d" % aid) == "1", (sql("select count(*) from act_reg where activity_id = %d" % aid), sql("select count(*) from act_price where activity_id = %d" % aid)))

    st, on = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": True})
    check("تشغيلها تاني بيرجّع بياناتها زي ما هي", st == 200 and mods(on).get("registration") is True and sql("select count(*) from act_reg where activity_id = %d" % aid) == "1", (st, mods(on)))

    st, add = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "store", "enabled": True})
    check("ممكن يضيف وحدة جديدة والنشاط مفتوح", st == 200 and mods(add).get("store") is True, (st, mods(add)))
    st, add2 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "transport", "enabled": True})
    check("وممكن يضيف انتقالات كمان", st == 200 and mods(add2).get("transport") is True, (st, mods(add2)))

    st, cl = api("/api/act2", "POST", {"op": "close", "id": aid})
    st2, off2 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "attendance", "enabled": False})
    check("بعد الإقفال: مفيش تعطيل وحدة", st2 == 409, (st, st2))
    st3, sv2 = api("/api/act2", "POST", {"op": "save", "id": aid, "name": "فحص وحدات النشاط", "capacity": 99})
    check("بعد الإقفال: مفيش تعديل بيانات", st3 == 409, st3)
    st4, rg2 = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [int(sql("select id from members where sector='كشافة' order by id offset 1 limit 1"))]})
    check("بعد الإقفال: مفيش تسجيل جديد", st4 == 409, st4)
    check("ولا حاجة اتمسحت بعد الإقفال", sql("select count(*) from act_reg where activity_id = %d" % aid) == "1" and sql("select count(*) from act_module where activity_id = %d" % aid) == "4", (sql("select count(*) from act_reg where activity_id = %d" % aid), sql("select count(*) from act_module where activity_id = %d" % aid)))

    # وحدة غير معروفة في القايمة الثابتة
    st, uk = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "shipping", "enabled": True})
    check("وحدة بره القايمة الثابتة مرفوضة", st == 400, (st, uk.get("error")))

    # نشاط بوحدة واحدة بس: العدادات بتاعة التسجيل والدفع بتظهر صفر
    st, sv3 = api("/api/act2", "POST", {"op": "save", "name": "فحص وحدات بوحدة", "year_label": "2026", "capacity": 5,
                                        "modules": ["attendance"], "audience": {"sector": "كشافة"}, "prices": [{"name": "عادي", "price": 100}]})
    aid3 = (sv3.get("activity") or {}).get("id")
    c3 = (sv3.get("activity") or {}).get("counts") or {}
    check("الوحدة غير المختارة مش ظاهرة ومش محسوبة", st == 200 and mods(sv3) == {"attendance": True} and c3.get("registered") == 0 and c3.get("due") == 0, (st, mods(sv3), c3))
    st, rg3 = api("/api/act2", "POST", {"op": "register", "activity_id": aid3, "member_ids": [int(sql("select id from members where sector='كشافة' order by id limit 1"))]})
    check("تسجيل في نشاط من غير وحدة تسجيل مرفوض", st == 409, st)

    # العدادات بتحترم تعطيل الوحدة
    st, off2 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": False})
    c_off = (off2.get("activity") or {}).get("counts") or {}
    check("تعطيل وحدة التسجيل بيصفّر عداداتها", st == 200 and c_off.get("registered") == 0 and c_off.get("due") == 0, (st, c_off))
    st, on2 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": True})
    c_on = (on2.get("activity") or {}).get("counts") or {}
    check("تشغيلها بيرجّع العدادات زي ما كانت", st == 200 and c_on.get("registered") == 1, (st, c_on))

    cleanup()
    check("التنضيف رجّع الجداول زي الأول", sql("select count(*) from act_activity where name like 'فحص وحدات%'") == "0" and sql("select count(*) from act_module where activity_id not in (select id from act_activity)") == "0", "ok")
    check("عدد الأفراد ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
