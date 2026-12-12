"""ثوابت دفتر الخزنة (المرحلة ٥) — كل ثابت بيتأكد من الكود مش من تنضيف بيانات.

١) إلغاء دفعة بيعمل قيد عكسي في نفس المعاملة، فمفيش دفعة ملغية تفضل مقيدة.
٢) أي قيد بيتسجل بإيصال بيتربط بدفعته وقت الكتابة، فمفيش قيد يتيم يتولد من المسار ده.
٣) الخزنة مبتجمعش داخل وخارج في رقم واحد، وكل دفتر بيتطابق مع مدفوعاته.
"""
import json, os, subprocess, urllib.request, urllib.error

BASE = os.environ.get("BASE", "http://127.0.0.1:3999")
TOK = open("/tmp/tok_test.txt").read().strip()
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
# الفرد اللي الفحص بيشتغل عليه: أول فرد موجود فعلًا (الرقم ٣٥ كان من بيانات قديمة)
MEMBER = int(os.environ.get("MEMBER", "0")) or int(subprocess.run(["psql", URI, "-tAc", "select min(id) from members"], capture_output=True, text=True).stdout.strip() or 0)
AMOUNT = 50
P = F = 0

def api(path, method="GET", body=None):
    req = urllib.request.Request(BASE + path, method=method,
        headers={"x-scout-session": TOK, "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")

def sql(q):
    return subprocess.run(["psql", URI, "-tAc", q], capture_output=True, text=True).stdout.strip()

def check(name, cond, detail=""):
    global P, F
    if cond: P += 1
    else: F += 1
    print(("PASS " if cond else "FAIL ") + name + (("  [" + str(detail) + "]") if detail else ""))

money_hash = lambda: sql("select md5(string_agg(id||':'||coalesce(paid::text,'')||':'||coalesce(p1::text,'')||':'||coalesce(p2::text,'')||':'||coalesce(p3::text,''),',' order by id)) from members")

h0 = money_hash()
st, d = api("/api/pay", "POST", {"id": MEMBER, "amount": AMOUNT, "way": "Cash"})
check("١-أ تسجيل دفعة نجح", st == 200 and d.get("receipt"), st)
rcpt = d.get("receipt", "")
pid = sql("select id from rel_payment where receipt = '" + rcpt.replace("'", "") + "'")
check("١-ب صف الدفعة اتكتب", bool(pid), pid)

row = sql("select coalesce(direction,'-')||'|'||amount||'|'||coalesce(book,'-') from rel_cash where payment_id = " + (pid or "0"))
check("٢ القيد اتولد مربوط بدفعته تلقائياً (داخل بنفس المبلغ وفي دفتر الاشتراك)", row.startswith("in|") and row.split("|")[1].startswith(str(AMOUNT)) and row.split("|")[2] == "sub", row)
check("٢-ب مفيش قيد جديد بلا ربط", sql("select count(*) from rel_cash where payment_id is null and note like '%" + rcpt.replace("'", "") + "%'") == "0")

st, rec = api("/api/books/recon")
sub = [b for b in rec.get("books", []) if b["book"] == "sub"][0]
check("٣-أ الخزنة بتفرّق داخل وخارج", sub.get("in_sum") is not None and sub.get("out_sum") is not None and sub["book_sum"] == sub["in_sum"] - sub["out_sum"], str(sub.get("in_sum")) + "/" + str(sub.get("out_sum")))
check("٣-ب كل دفتر بيتطابق مع مدفوعاته (الفرق = القيود اليتيمة بس)", sub["diff_linked_vs_book"] == sub["unlinked_sum"], str(sub["diff_linked_vs_book"]) + " vs " + str(sub["unlinked_sum"]))

st, d2 = api("/api/pay2", "POST", {"void": rcpt, "actor": "فحص الثوابت"})
check("١-ج إلغاء الدفعة نجح", st == 200, st)
check("١-د الدفعة اتعلّمت ملغية", sql("select coalesce(voided,'0') from rel_payment where id = " + (pid or "0")) == "1")
rev = sql("select coalesce(direction,'-')||'|'||amount from rel_cash where payment_id = " + (pid or "0") + " and direction = 'out'")
check("١-هـ اتولد قيد عكسي في نفس المعاملة", rev.startswith("out|") and rev.split("|")[1].startswith(str(AMOUNT)), rev)
net = sql("select coalesce(sum(case when direction='out' then -amount else amount end),0) from rel_cash where payment_id = " + (pid or "0"))
check("١-و صافي قيود الدفعة الملغية = صفر (مش فضلت مقيدة)", float(net or 0) == 0, net)
check("١-ز أرقام فلوس الفرد رجعت زي ما كانت", money_hash() == h0)

st, rec2 = api("/api/books/recon")
sub2 = [b for b in rec2.get("books", []) if b["book"] == "sub"][0]
check("٣-ج بعد الإلغاء الدفتر لسه متطابق مع مدفوعاته", sub2["diff_linked_vs_book"] == sub2["unlinked_sum"], str(sub2["diff_linked_vs_book"]) + " vs " + str(sub2["unlinked_sum"]))
st, cash = api("/api/cash")
ents = [e for b in (cash.get("books") or []) for e in (b.get("entries") or [])]
check("٣-د الخزنة مبتعرضش رقم مدموج: كل قيد ليه اتجاه", bool(ents) and all(e.get("dir") in ("in", "out") for e in ents), len(ents))

# ===== مسار المعسكر: قيد يدوي في دفتر المعسكر مايلمسش الاشتراك =====
sub_before = [b for b in api("/api/books/recon")[1].get("books", []) if b["book"] == "sub"][0]
member_paid_before = sql("select coalesce(paid::text,'0') from members where id = " + str(MEMBER))
# دفتر المعسكر بيظهر في التقرير بس لو فيه قيود؛ لو مش موجود فمجموعه صفر
camp_books = [b for b in api("/api/books/recon")[1].get("books", []) if b["book"] == "camp2027"]
camp_before = camp_books[0]["book_sum"] if camp_books else 0
st, c1 = api("/api/cash", "POST", {"op": "entry", "id": "camp2027", "amount": 25, "direction": "in", "note": "قيد فحص الثوابت — معسكر"})
check("٤-أ قيد يدوي في دفتر المعسكر اتسجل", st == 200, st)
rec3 = api("/api/books/recon")[1]
camp_l = [b for b in rec3.get("books", []) if b["book"] == "camp2027"]
check("٤-أ٢ دفتر المعسكر ظهر بعد القيد", bool(camp_l), len(rec3.get("books", [])))
camp = camp_l[0] if camp_l else {"book_sum": 0}
sub_after = [b for b in rec3.get("books", []) if b["book"] == "sub"][0]
check("٤-ب دفتر المعسكر زاد بمقدار القيد بالظبط", abs(camp["book_sum"] - (camp_before + 25)) < 0.01, str(camp_before) + " → " + str(camp["book_sum"]))
check("٤-ج دفتر الاشتراك ما اتغيرش بالقيد ده", sub_after["book_sum"] == sub_before["book_sum"], str(sub_before["book_sum"]) + " → " + str(sub_after["book_sum"]))
check("٤-د فلوس اشتراك الفرد ما اتغيرتش", sql("select coalesce(paid::text,'0') from members where id = " + str(MEMBER)) == member_paid_before)
check("٤-هـ دفتر المعسكر بيتطابق مع قيوده (القيد اليدوي بلا دفعة)", camp["diff_linked_vs_book"] == camp["unlinked_sum"], str(camp["diff_linked_vs_book"]) + " vs " + str(camp["unlinked_sum"]))

# ===== مسار المعسكر الكامل: مفيش فلوس معسكر بلا تسجيل =====
stc, cardd = api("/api/card?id=" + str(MEMBER))
mkey = (cardd.get("member") or {}).get("k") or ""
check("٥-أ مفتاح الفرد متاح للفحص", bool(mkey), mkey)
camp_book_before = [b for b in api("/api/books/recon")[1].get("books", []) if b["book"] == "camp2027"][0]
st, unr = api("/api/pay2", "POST", {"key": mkey, "amount": 30, "campId": "camp2027"})
check("٥-ب دفعة معسكر لفرد مش مسجل مرفوضة", st == 400, str(st) + " " + str(unr.get("error", ""))[:40])
camp_after_refuse = [b for b in api("/api/books/recon")[1].get("books", []) if b["book"] == "camp2027"][0]
check("٥-ج المرفوض ماسابش قيد ولا فلوس", camp_after_refuse["entries"] == camp_book_before["entries"], str(camp_book_before["entries"]) + " → " + str(camp_after_refuse["entries"]))
st, reg = api("/api/act", "POST", {"op": "register", "id": "camp2027", "key": mkey})
check("٥-د التسجيل في المعسكر نجح", st == 200, st)
reg_row = sql("select coalesce(amount::text,'0') from rel_camp_reg where member_id = " + str(MEMBER) + " and camp_id = (select id from rel_camp order by id limit 1)")
check("٥-هـ التسجيل كتب صف بمبلغ المعسكر", reg_row not in ("", "0"), reg_row)
st, sub_c = api("/api/sub?member=" + str(MEMBER))
check("٥-و مطلوب المعسكر بقى ظاهر من مصدره", (sub_c.get("camp") or {}).get("required", 0) > 0, str((sub_c.get("camp") or {}).get("required")))
st, paid_c = api("/api/pay2", "POST", {"key": mkey, "amount": 30, "campId": "camp2027"})
check("٥-ز دفعة معسكر لفرد مسجل مقبولة", st == 200 and paid_c.get("receipt"), st)
camp_book_after = [b for b in api("/api/books/recon")[1].get("books", []) if b["book"] == "camp2027"][0]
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
    check("٦-و صرف أكبر من المتاح مرفوض (409 تعارض مع المتاح)", st == 409, st)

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

print("SUMMARY pass=%d fail=%d" % (P, F))
raise SystemExit(0 if F == 0 else 1)
