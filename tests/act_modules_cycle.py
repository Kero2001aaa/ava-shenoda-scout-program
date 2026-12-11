"""لفة تعطيل وتشغيل كل وحدة من الـ١٥ على نشاط واحد، والبيانات بتفضل زي ما هي."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

CAPS = ["registration", "payment", "attendance", "transport", "accommodation", "store", "permissions",
        "budget", "safety", "volunteers", "badges", "evaluation", "certificates", "media", "report"]
NAME = "فحص وحدات النشاط"


def cleanup():
    sql("delete from act_pay where reg_id in (select id from act_reg where activity_id in (select id from act_activity where name like 'فحص وحدات%')); "
        "delete from act_reg where activity_id in (select id from act_activity where name like 'فحص وحدات%'); "
        "delete from act_price where activity_id in (select id from act_activity where name like 'فحص وحدات%'); "
        "delete from act_plan where activity_id in (select id from act_activity where name like 'فحص وحدات%'); "
        "delete from act_audience where activity_id in (select id from act_activity where name like 'فحص وحدات%'); "
        "delete from act_module where activity_id in (select id from act_activity where name like 'فحص وحدات%'); "
        "delete from act_activity where name like 'فحص وحدات%'; "
        "delete from act_module where activity_id not in (select id from act_activity)")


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
    st, sv = api("/api/act2", "POST", {"op": "save", "name": NAME, "year_label": "2026", "capacity": 5, "modules": CAPS,
                                       "audience": {"sector": "كشافة"}, "prices": [{"name": "عادي", "price": 100}], "plan": [{"mode": "full"}]})
    aid = (sv.get("activity") or {}).get("id")
    api("/api/act2", "POST", {"op": "register", "activity_id": aid, "member_ids": mids})
    api("/api/act2", "POST", {"op": "pay", "activity_id": aid, "member_id": mids[0], "amount": 50})
    base = rowcounts(aid)
    check("النشاط جاهز بكل الوحدات وبيانات في وحدتين", base["act_reg"] == "2" and base["act_module"] == "15" and base["act_pay"] == "1", base)
    # ===== ب) تعطيل وتشغيل كل وحدة واحدة واحدة =====
    bad = []
    for cap in CAPS:
        st1, off = api("/api/act2", "POST", {"op": "module_toggle", "activity_id": aid, "module": cap, "enabled": False, "light": True})
        if not (st1 == 200 and off.get("enabled") is False):
            bad.append((cap, st1, off.get("enabled")))
    check("كل وحدة من الـ١٥ بتتعطّل لوحدها", not bad, bad[:3])
    offn = sql("select count(*) from act_module where activity_id = %d and not enabled" % aid)
    check("الـ١٥ كلهم متعطلين والبيانات ما اتمسحتش", offn == "15" and rowcounts(aid) == base, (offn, rowcounts(aid), base))
    st, back = api("/api/act2", "POST", {"op": "save", "id": aid, "name": NAME, "year_label": "2026", "capacity": 5, "modules": CAPS})
    onn = sql("select count(*) from act_module where activity_id = %d and enabled" % aid)
    check("إعادة التفعيل بترجّع الـ١٥ والبيانات زي ما هي", st == 200 and onn == "15" and rowcounts(aid) == base, (st, onn, rowcounts(aid)))


    cleanup()
    fin = sql("select (select count(*) from act_activity where name like 'فحص وحدات%')||'|'||(select count(*) from act_module where activity_id not in (select id from act_activity))||'|'||(select count(*) from members)")
    check("التنضيف رجّع الجداول والعدد ٢٥٨١", fin == "0|0|2581", fin)


run()
print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
