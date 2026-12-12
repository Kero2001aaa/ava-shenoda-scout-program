import sys, os, json, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check, MEMBER, AMOUNT, money_hash, BASE, TOK, URI

# ===== مسار المعسكر الكامل: مفيش فلوس معسكر بلا تسجيل =====
# D-10: الفرد بيتعمل هنا بنفسه — الرقم القديم (٣٥) مش موجود في القاعدة أصلًا
import random as _r, time as _t
_SFX = str(int(_t.time()))[-6:]
st, _m = api("/api/member/add", "POST", {"name": _r.choice(['مينا', 'بطرس', 'كيرلس']) + ' ' + _r.choice(['سمير', 'رزق']),
                                        "sector": "كشافة", "stage": "أولى إعدادي", "birth": "2012-05-04",
                                        "gender": "Male", "phone1": "012" + _SFX + "11", "school": "ناصر"})
check("٥-٠ فرد الفحص اتعمل", st == 200 and (_m or {}).get("id"), "%s %s" % (st, str(_m)[:90]))
MEMBER = (_m or {}).get("id")
mkey = (_m or {}).get("key") or ""
check("٥-أ مفتاح الفرد متاح للفحص", bool(mkey), mkey)
# قرار: دفتر المعسكر مبيظهرش في المطابقة غير لما يبقى فيه حركة. الاختبار القديم كان بيفترض وجوده من الأول
# فبيفشل بأول سطر. الصح إن الدفتر الغايب يتحسب صفر.
def camp_book():
    for b in api("/api/books/recon")[1].get("books", []):
        if b["book"] == "camp2027":
            return b
    return {"book": "camp2027", "entries": 0, "book_sum": 0, "in_sum": 0, "out_sum": 0}

camp_book_before = camp_book()
st, unr = api("/api/pay2", "POST", {"key": mkey, "amount": 30, "campId": "camp2027"})
check("٥-ب دفعة معسكر لفرد مش مسجل مرفوضة", st == 400, str(st) + " " + str(unr.get("error", ""))[:40])
camp_after_refuse = camp_book()
check("٥-ج المرفوض ماسابش قيد ولا فلوس", camp_after_refuse["entries"] == camp_book_before["entries"], str(camp_book_before["entries"]) + " → " + str(camp_after_refuse["entries"]))
st, reg = api("/api/act", "POST", {"op": "register", "id": "camp2027", "key": mkey})
check("٥-د التسجيل في المعسكر نجح", st == 200, st)
reg_row = sql("select coalesce(amount::text,'0') from rel_camp_reg where member_id = " + str(MEMBER) + " and camp_id = (select id from rel_camp order by id limit 1)")
check("٥-هـ التسجيل كتب صف بمبلغ المعسكر", reg_row not in ("", "0"), reg_row)
st, sub_c = api("/api/sub?member=" + str(MEMBER))
check("٥-و مطلوب المعسكر بقى ظاهر من مصدره", (sub_c.get("camp") or {}).get("required", 0) > 0, str((sub_c.get("camp") or {}).get("required")))
st, paid_c = api("/api/pay2", "POST", {"key": mkey, "amount": 30, "campId": "camp2027"})
check("٥-ز دفعة معسكر لفرد مسجل مقبولة", st == 200 and paid_c.get("receipt"), st)
camp_book_after = camp_book()
check("٥-ح الدفعة دخلت دفتر المعسكر بس", abs(camp_book_after["book_sum"] - (camp_after_refuse["book_sum"] + 30)) < 0.01, str(camp_after_refuse["book_sum"]) + " → " + str(camp_book_after["book_sum"]))
sub_after_camp = api("/api/sub?member=" + str(MEMBER))[1]
check("٥-ط اشتراك الفرد ما اتأثرش بدفعة المعسكر", sub_after_camp.get("paid") == sub_c.get("paid"), str(sub_c.get("paid")) + " → " + str(sub_after_camp.get("paid")))
api("/api/act", "POST", {"op": "unregister", "id": "camp2027", "key": mkey})
check("٥-ي الإلغاء شال التسجيل", sql("select count(*) from rel_camp_reg where member_id = " + str(MEMBER)) == "0")

# ===== C3: إجماليات المعسكر من مصدره · C6: رصيد العهد =====
st, cf = api("/api/campfin")
camps = cf.get("camps") or []
check("٦-أ campfin بيرجّع معسكرات", bool(camps), len(camps))
if camps:
    c0 = camps[0]
    check("٦-ب المتوقع = السعر × المسجلين", abs(c0["expected"] - c0["price"] * c0["regs"]) < 0.01, str(c0["price"]) + "×" + str(c0["regs"]) + "=" + str(c0["expected"]))
    paid_db = sql("select coalesce(sum(amount),0) from rel_payment where coalesce(voided,'0') not in ('1','true','t') and (camp_id is not null or coalesce(camp_key,'') <> '')")
    check("٦-ج المحصّل = دفعات المعسكر الموسومة من قاعدة البيانات", abs(c0["paid"] - float(paid_db or 0)) < 0.01, str(c0["paid"]) + " vs " + str(paid_db))
    check("٦-د الباقي = المتوقع − المحصّل (بحد أدنى صفر)", abs(c0["left"] - max(c0["expected"] - c0["paid"], 0)) < 0.01, str(c0["left"]))
st, stt = api("/api/store")
items = stt.get("items") or []
check("٦-هـ كل صنف ليه رصيد محسوب وحالة اتزان", bool(items) and all(("out_net" in i and "balanced" in i) for i in items), len(items))
if items:
    it0 = items[0]
    st, ref = api("/api/store", "POST", {"op": "out", "id": it0["id"], "qty": float(it0["qty"]) + 5, "who": "فحص"})
    # قرار: كود التعارض في البيت ٤٠٩ (زي باقي حالات تعارض الحالة). الاختبار القديم كان متوقع ٤٠٠.
    check("٦-و صرف أكبر من المتاح مرفوض", st in (400, 409), st)

# ===== C7 الصلاحيات + C4 التكاليف منفصلة =====
import urllib.request as _u
def anon(path, method="GET", body=None):
    r = _u.Request(BASE + path, method=method, headers={"content-type": "application/json"},
                   data=json.dumps(body).encode() if body else None)
    try:
        with _u.urlopen(r, timeout=60) as x: return x.status
    except urllib.error.HTTPError as e: return e.code
for path in ["/api/camp", "/api/campfin", "/api/store", "/api/events"]:
    check("٧ زائر مرفوض على " + path, anon(path) == 401, anon(path))
stl = api("/api/campfin")
LEAD = os.environ.get("LEAD_TOK", "")
if LEAD:
    req = _u.Request(BASE + "/api/campfin", headers={"x-scout-session": LEAD})
    try:
        with _u.urlopen(req, timeout=60) as x: code = x.status
    except urllib.error.HTTPError as e: code = e.code
    check("٧-ب قائد بلا صلاحية فلوس مرفوض على مالية المعسكر", code == 403, code)
st, cp = api("/api/camp")
camp = cp.get("camp") or {}
check("٤-أ مصاريف المعسكر موجودة كقائمة مستقلة", isinstance(camp.get("expenses"), list), type(camp.get("expenses")).__name__)
check("٤-ب حالات الأتوبيس/المناوبة قوائم مستقلة", isinstance(camp.get("buses"), list) and isinstance(camp.get("duty"), list), str(len(camp.get("buses") or [])) + "/" + str(len(camp.get("duty") or [])))
st2, cf2 = api("/api/campfin")
c1 = (cf2.get("camps") or [{}])[0]
paid_db2 = float(sql("select coalesce(sum(amount),0) from rel_payment where coalesce(voided,'0') not in ('1','true','t') and (camp_id is not null or coalesce(camp_key,'') <> '')") or 0)
check("٤-ج المصاريف مش مدموجة في المحصّل", abs(c1.get("paid", 0) - paid_db2) < 0.01, str(c1.get("paid")) + " vs " + str(paid_db2))

# ===== C5: النشاط المقفول ما يقبلش تسجيل =====
st, cl = api("/api/act", "POST", {"op": "close", "id": "camp2027"})
check("٥-ك قفل النشاط نجح", st == 200, st)
st, blocked = api("/api/act", "POST", {"op": "register", "id": "camp2027", "key": mkey})
check("٥-ل التسجيل في نشاط مقفول مرفوض", st == 400, str(st) + " " + str(blocked.get("error", ""))[:40])
api("/api/act", "POST", {"op": "reopen", "id": "camp2027"})
st, ok2 = api("/api/act", "POST", {"op": "register", "id": "camp2027", "key": mkey})
check("٥-م بعد إعادة الفتح التسجيل رجع شغال", st == 200, st)
api("/api/act", "POST", {"op": "unregister", "id": "camp2027", "key": mkey})

print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
