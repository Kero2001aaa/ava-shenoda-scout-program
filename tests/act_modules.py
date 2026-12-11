"""وحدات النشاط: كل القدرات الـ١٥ مع بعض، تعطيل/تشغيل كل وحدة، عدادات بتحترم الوحدات، والقفل بيمنع كل تعديل."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

CAPS = ["registration", "payment", "attendance", "transport", "accommodation", "store", "permissions",
        "budget", "safety", "volunteers", "badges", "evaluation", "certificates", "media", "report"]
NAME = "فحص وحدات النشاط"
NAME1 = "فحص وحدات بوحدة"


def cleanup():
    for t in ("act_pay", "act_reg", "act_price", "act_plan", "act_audience", "act_module"):
        if t == "act_pay":
            sql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (select id from act_activity where name like 'فحص وحدات%'))")
        else:
            sql("delete from %s where activity_id in (select id from act_activity where name like 'فحص وحدات%%')" % t)
    sql("delete from act_activity where name like 'فحص وحدات%'")
    sql("delete from act_module where activity_id not in (select id from act_activity)")


def mods(res):
    return {x["module"]: x["enabled"] for x in ((res.get("activity") or {}).get("modules") or [])}


def counts(res):
    return (res.get("activity") or {}).get("counts") or {}


def rowcounts(aid):
    q = ("select (select count(*) from act_reg where activity_id = {a})||'|'||"
         "(select count(*) from act_price where activity_id = {a})||'|'||"
         "(select count(*) from act_plan where activity_id = {a})||'|'||"
         "(select count(*) from act_audience where activity_id = {a})||'|'||"
         "(select count(*) from act_module where activity_id = {a})||'|'||"
         "(select count(*) from act_pay where reg_id in (select id from act_reg where activity_id = {a}))").format(a=aid)
    v = sql(q).split("|")
    return dict(zip(("act_reg", "act_price", "act_plan", "act_audience", "act_module", "act_pay"), v))


def run():
    cleanup()
    mids = [int(x) for x in (sql("select id from members where sector = 'كشافة' order by id limit 2") or "").split()]
    check("فيه فردين للفحص", len(mids) == 2, mids)

    # ===== أ) نشاط بكل القدرات الـ١٥ =====
    st, sv = api("/api/act2", "POST", {"op": "save", "name": NAME, "year_label": "2026", "capacity": 5, "modules": CAPS,
                                       "audience": {"sector": "كشافة"}, "prices": [{"name": "عادي", "price": 100}], "plan": [{"mode": "full"}]})
    aid = (sv.get("activity") or {}).get("id")
    m = mods(sv)
    check("كل الـ١٥ وحدة ظاهرة وشغالة", st == 200 and aid and len(m) == 15 and all(m.values()) and set(m) == set(CAPS), (st, len(m)))

    st, rg = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": mids})
    c1 = counts(rg)
    check("تسجيل ٢ على سعة ٥: مسجل ٢ ومطلوب ٢٠٠", st == 200 and c1.get("registered") == 2 and c1.get("due") == 200, (st, c1))
    st, pay = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": mids[0], "amount": 50})
    check("دفعة ٥٠ اتسجلت والمدفوع ٥٠", st == 200 and counts(pay).get("paid") == 50, (st, counts(pay)))

    base = rowcounts(aid)
    check("البيانات الأساسية موجودة قبل أي تعطيل", base["act_reg"] == "2" and base["act_price"] == "1" and base["act_module"] == "15", base)

    # ===== ج) العدادات بتحترم تعطيل الوحدة =====
    st, offp = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "payment", "enabled": False})
    cp = counts(offp)
    check("تعطيل الدفع بيصفّر المدفوع والمطلوب", st == 200 and cp.get("paid") == 0 and cp.get("due") == 0, (st, cp))
    st, pa = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": mids[1], "amount": 10})
    check("دفع في وحدة دفع متعطلة مرفوض", st == 409, st)
    st, onp = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "payment", "enabled": True})
    check("تشغيل الدفع بيرجّع الأرقام", st == 200 and counts(onp).get("paid") == 50 and counts(onp).get("due") == 150, (st, counts(onp)))

    st, offr = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": False})
    check("تعطيل التسجيل بيصفّر عدادات التسجيل", st == 200 and counts(offr).get("registered") == 0, (st, counts(offr)))
    st, rgx = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [mids[0]]})
    check("تسجيل في وحدة تسجيل متعطلة مرفوض", st == 409, st)
    st, onr = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "registration", "enabled": True})
    check("تشغيل التسجيل بيرجّع العدد ٢", st == 200 and counts(onr).get("registered") == 2, (st, counts(onr)))

    # ===== د) وحدة غير معروفة + وحدة مش مختارة =====
    st, uk = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "shipping", "enabled": True})
    check("وحدة بره القايمة الثابتة مرفوضة", st == 400, (st, uk.get("error")))
    st, sv3 = api("/api/act2", "POST", {"op": "save", "name": NAME1, "year_label": "2026", "capacity": 5,
                                        "modules": ["attendance"], "audience": {"sector": "كشافة"}, "prices": [{"name": "عادي", "price": 100}]})
    aid3 = (sv3.get("activity") or {}).get("id")
    c3 = counts(sv3)
    check("الوحدة غير المختارة مش ظاهرة ومش محسوبة", st == 200 and mods(sv3) == {"attendance": True} and c3.get("registered") == 0 and c3.get("due") == 0, (st, mods(sv3), c3))
    st, rg3 = api("/api/act2", "POST", {"op": "register", "activity_id": aid3, "member_ids": [mids[0]]})
    check("تسجيل في نشاط من غير وحدة تسجيل مرفوض", st == 409, st)

    # ===== هـ) القفل =====
    before_close = rowcounts(aid)
    st, cl = api("/api/act2", "POST", {"op": "close", "id": aid})
    check("النشاط اتقفل", st == 200 and (cl.get("closed") is True or cl.get("ok") is True), st)
    st, t1 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "attendance", "enabled": False})
    st2, t2 = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": "transport", "enabled": True})
    check("بعد القفل: مفيش تعطيل ولا إضافة وحدة", st == 409 and st2 == 409, (st, st2))
    st3, t3 = api("/api/act2", "POST", {"op": "save", "id": aid, "name": NAME, "capacity": 99})
    check("بعد القفل: مفيش تعديل بيانات", st3 == 409, st3)
    st4, t4 = api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": [mids[1]]})
    st5, t5 = api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": mids[0], "amount": 5})
    check("بعد القفل: مفيش تسجيل ولا دفع", st4 == 409 and st5 == 409, (st4, st5))
    after_close = rowcounts(aid)
    check("مفيش حذف نهائي بعد القفل والبيانات كلها موجودة", after_close == before_close, (after_close, before_close))

    cleanup()
    check("التنضيف رجّع الجداول زي الأول", sql("select count(*) from act_activity where name like 'فحص وحدات%'") == "0" and sql("select count(*) from act_module where activity_id not in (select id from act_activity)") == "0", "ok")
    check("عدد الأفراد ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
