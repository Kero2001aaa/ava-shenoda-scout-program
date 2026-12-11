"""استثناء الرسم: فرد واحد وجماعي بفلتر، مع معاينة قبل التنفيذ وإلغاء بالدفعة.

بيتحقق من: مطلوب الفرد المستثنى = صفر · الإجمالي بينقص بمقدار سعره بالظبط ·
عدد المستثنين بيزيد واحد · الإلغاء بيرجع كل حاجة زي ما كانت.
"""
import sys, os
from urllib.parse import quote
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check

FEE = "fee-sub-2026"
PRICE = float(sql("select price from lk_fee where id = '%s'" % FEE) or 0)


def money():
    d = api("/api/money")[1]
    t = d.get("totals") or {}
    n = int(t.get("n") or d.get("members") or 0)
    return float(t.get("req") or 0), int(d.get("exempt_members") or 0), n


def run():
    req0, ex0, n0 = money()
    check("قبل: مفيش مستثنين والمطلوب = عدد الأفراد × السعر", ex0 == 0 and abs(req0 - n0 * PRICE) < 0.01, (req0, ex0, n0, PRICE))

    # قطاع قادة: صفر أفراد
    st, p0 = api("/api/fees2", "POST", {"op": "preview", "fee_id": FEE, "filter": {"sector": "قادة"}, "exempt": True})
    check("معاينة قطاع قادة: صفر مطابق", st == 200 and p0.get("matched") == 0 and p0.get("would_change") == 0, p0)
    st, a0 = api("/api/fees2", "POST", {"op": "exempt_bulk", "fee_id": FEE, "filter": {"sector": "قادة"}, "exempt": True, "reason": "فحص", "apply": True})
    check("تنفيذ على قطاع قادة مش بيغيّر حاجة", st == 200 and a0.get("changed") == 0, a0)

    # مرحلة عليها أفراد
    stg = "أولى جامعة"
    cnt = int(sql("select count(*) from members where stage = '%s'" % stg) or 0)
    st, pv = api("/api/fees2", "POST", {"op": "preview", "fee_id": FEE, "filter": {"stage": stg}, "exempt": True})
    check("معاينة المرحلة بتطلع العدد الصح", st == 200 and pv.get("matched") == cnt and pv.get("would_change") == cnt, (pv, cnt))

    st, rq = api("/api/fees2", "POST", {"op": "exempt_bulk", "fee_id": FEE, "filter": {"stage": stg}, "exempt": True})
    check("من غير تأكيد صريح مفيش تنفيذ", st == 409 and rq.get("need_apply") is True, (st, rq))

    st, ap = api("/api/fees2", "POST", {"op": "exempt_bulk", "fee_id": FEE, "filter": {"stage": stg}, "exempt": True, "reason": "استثناء فحص", "apply": True})
    batch = ap.get("batch_id")
    check("التنفيذ الجماعي نجح", st == 200 and ap.get("changed") == cnt and batch, ap)

    req1, ex1, n1 = money()
    check("الإجمالي نقص بمقدار العدد × السعر", abs((req0 - req1) - cnt * PRICE) < 0.01, (req0, req1, cnt, PRICE))
    check("عدد المستثنين زاد بالعدد", ex1 == cnt, (ex1, cnt))
    check("العدد الكلي ما اتغيرش", n1 == n0, (n0, n1))

    row = sql("select m.id, m.sector, coalesce(m.roster_no, 0) from rel_member_fee rf join members m on m.id = rf.member_id where rf.fee_id = '%s' and rf.exempt and rf.exempt_batch = '%s' limit 1" % (FEE, batch)) or "0||0"
    parts = row.split("|"); one = int(parts[0] or 0); sec_one = parts[1]; roster_one = parts[2]
    card = api("/api/card?key=" + quote("%s|%s" % (sec_one, roster_one)))[1] if one else {}
    check("الفرد المستثنى مطلوبه صفر", one > 0 and bool(card.get("money")) and float((card.get("money") or {}).get("req") or 0) == 0, (one, sec_one, (card.get("money") or {})))

    st, pr = api("/api/fees2", "POST", {"op": "undo_exempt", "fee_id": FEE, "batch_id": batch})
    check("معاينة الإلغاء بتقول الكم", st == 200 and pr.get("would_change") == cnt, pr)
    st, un = api("/api/fees2", "POST", {"op": "undo_exempt", "fee_id": FEE, "batch_id": batch, "apply": True})
    check("الإلغاء الجماعي نفّذ", st == 200 and un.get("changed") == cnt, un)

    req2, ex2, n2 = money()
    check("بعد الإلغاء: المطلوب رجع زي الأول", abs(req2 - req0) < 0.01, (req0, req2))
    check("بعد الإلغاء: عدد المستثنين صفر", ex2 == 0, ex2)
    print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
    raise SystemExit(0 if C.F == 0 else 1)


run()
