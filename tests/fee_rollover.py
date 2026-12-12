"""التجديد السنوي للاشتراك: سنة جديدة، كل الأفراد عليها، والاستثناءات تنتقل بعلامة مراجعة."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

FEE = "fee-sub-2026"
NEW = "fee-sub-2026-2027"


def req():
    return float((api("/api/money")[1].get("totals") or {}).get("req") or 0)


def run():
    sql("delete from rel_member_fee where fee_id = '%s'" % NEW)
    sql("delete from lk_fee where id = '%s'" % NEW)
    base = req()
    # الأفراد المحذوفين (أرشيف) مالهمش مستحقات، فالعدد المفروض يتقاس على النشطين بس
    n = int(sql("select count(*) from members where coalesce(status,'') <> 'محذوف'") or 0)
    price = float(sql("select price from lk_fee where id = '%s'" % FEE) or 0)
    check("قبل التجديد: المطلوب = الأفراد × سعر ٢٠٢٦", abs(base - n * price) < 0.01, (base, n, price))

    rows_2026_before = int(sql("select count(*) from rel_member_fee where fee_id = '%s'" % FEE) or 0)
    # استثناء فرد واحد قبل التجديد
    one = sql("select id from members order by id limit 1")
    api("/api/fees2", "POST", {"op": "exempt", "fee_id": FEE, "member_id": int(one), "exempt": True, "reason": "سبب تجربة"})
    ex_before = int(api("/api/money")[1].get("exempt_members") or 0)
    check("استثناء فرد واحد قبل التجديد", ex_before == 1, ex_before)

    st, pv = api("/api/fees2", "POST", {"op": "rollover_preview", "from_fee_id": FEE, "to_year": "2027"})
    check("المعاينة: عدد الأفراد والاستثناءات المنتقلة", st == 200 and pv.get("members") == n and pv.get("exemptions_carried") == 1, pv)

    st, rq = api("/api/fees2", "POST", {"op": "rollover", "from_fee_id": FEE, "to_year": "2027"})
    check("من غير تأكيد مفيش تجديد", st == 409 and rq.get("need_apply") is True, (st, rq))

    st, ap = api("/api/fees2", "POST", {"op": "rollover", "from_fee_id": FEE, "to_year": "2027", "price": 250, "apply": True})
    check("التجديد اتنفذ", st == 200 and ap.get("members") == n and ap.get("exemptions_carried") == 1, ap)

    linked_new = int(sql("select count(*) from rel_member_fee where fee_id = '%s'" % NEW) or 0)
    check("كل الأفراد على رسم ٢٠٢٧", linked_new == n, (linked_new, n))
    check("المطلوب بقى على سعر ٢٠٢٧", abs(req() - (n - 1) * 250) < 0.01, (req(), (n - 1) * 250))
    check("الاستثناء انتقل ومعلّم للمراجعة", sql("select count(*) from rel_member_fee where fee_id = '%s' and exempt and exempt_review" % NEW) == "1", sql("select count(*) from rel_member_fee where fee_id = '%s' and exempt and exempt_review" % NEW))
    st, rl = api("/api/fees2", "POST", {"op": "review_list"})
    check("قائمة المراجعة فيها الفرد", st == 200 and rl.get("count") == 1, rl.get("count"))
    # رسم ٢٠٢٦ بيفضل زي ما هو بعد التجديد (بعدد صفوفه اللي قبل التجديد، بما فيهم صف الفرد المؤرشف)
    check("رسم ٢٠٢٦ ما اتغيرش", sql("select count(*) from rel_member_fee where fee_id = '%s'" % FEE) == str(rows_2026_before), sql("select count(*) from rel_member_fee where fee_id = '%s'" % FEE))

    # تنضيف: نرجع لسنة ٢٠٢٦
    sql("delete from rel_member_fee where fee_id = '%s'" % NEW)
    sql("delete from lk_fee where id = '%s'" % NEW)
    api("/api/fees2", "POST", {"op": "exempt", "fee_id": FEE, "member_id": int(one), "exempt": False})
    check("بعد التنضيف المطلوب رجع زي الأول", abs(req() - base) < 0.01, (base, req()))
    print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
    raise SystemExit(0 if C.F == 0 else 1)


run()
