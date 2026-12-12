import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _ledger_common as C
from _ledger_common import api, sql, check, MEMBER, AMOUNT, money_hash, BASE, TOK, URI

# الفحص بيعمل فرده بنفسه: بيانات Kero الحقيقية ما بتتلمسش ولا بتتكتب عليها دفعة
if not os.environ.get("MEMBER"):
    sql("delete from rel_cash where payment_id in (select id from rel_payment where member_id in (select id from members where name = 'فحص دفتر الخزنة'))")
    sql("delete from rel_payment where member_id in (select id from members where name = 'فحص دفتر الخزنة')")
    sql("delete from members where name = 'فحص دفتر الخزنة'")
    sql("insert into members(id, k, name, sector, stage, status, gender, updated_at) values ((select coalesce(max(id),0)+1 from members), 'فحص دفتر|1', 'فحص دفتر الخزنة', 'كشافة', 'أولى إعدادي', 'نشط', 'Male', now())")
    MEMBER = int(sql("select id from members where name = 'فحص دفتر الخزنة' order by id desc limit 1"))

def book(rec, name):
    # الدفتر ممكن ميبانش في الرد لو لسه مفيش عليه ولا قيد — يعني رصيده صفر مش خطأ
    for b in (rec.get("books") or []):
        if b.get("book") == name:
            return b
    return {"book": name, "book_sum": 0, "in_sum": 0, "out_sum": 0, "diff_linked_vs_book": 0, "unlinked_sum": 0, "entries": 0}

def define_fee(mid, price):
    """قرار صاحب المشروع (G-5): ممنوع دفعة قبل ما رسم الفرد يتحدد.
    الاختبار بيدّي الفرد الاصطناعي رسم ثابت عشان الدفعة تبقى مسموحة."""
    fid = 'fee-ledger-1'
    sql("delete from rel_member_fee where fee_id = '%s'" % fid)
    sql("delete from lk_fee where id = '%s'" % fid)
    sql("insert into lk_fee(id, name, kind, price, active) values ('%s', 'رسم فحص', 'fixed', %s, true)" % (fid, price))
    sql("insert into rel_member_fee(id, member_id, fee_id, ts, who) values ((select coalesce(max(id),0)+1 from rel_member_fee), %s, '%s', now(), 'test')" % (int(mid), fid))
    return fid

define_fee(MEMBER, AMOUNT)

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
sub = book(rec, "sub")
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
sub2 = book(rec2, "sub")
check("٣-ج بعد الإلغاء الدفتر لسه متطابق مع مدفوعاته", sub2["diff_linked_vs_book"] == sub2["unlinked_sum"], str(sub2["diff_linked_vs_book"]) + " vs " + str(sub2["unlinked_sum"]))
st, cash = api("/api/cash")
ents = [e for b in (cash.get("books") or []) for e in (b.get("entries") or [])]
check("٣-د الخزنة مبتعرضش رقم مدموج: كل قيد ليه اتجاه", bool(ents) and all(e.get("dir") in ("in", "out") for e in ents), len(ents))

# ===== مسار المعسكر: قيد يدوي في دفتر المعسكر مايلمسش الاشتراك =====
sub_before = book(api("/api/books/recon")[1], "sub")
member_paid_before = sql("select coalesce(paid::text,'0') from members where id = " + str(MEMBER))
camp_before = book(api("/api/books/recon")[1], "camp2027")["book_sum"]
st, c1 = api("/api/cash", "POST", {"op": "entry", "id": "camp2027", "amount": 25, "direction": "in", "note": "قيد فحص الثوابت — معسكر"})
check("٤-أ قيد يدوي في دفتر المعسكر اتسجل", st == 200, st)
rec3 = api("/api/books/recon")[1]
camp = book(rec3, "camp2027")
sub_after = book(rec3, "sub")
check("٤-ب دفتر المعسكر زاد بمقدار القيد بالظبط", abs(camp["book_sum"] - (camp_before + 25)) < 0.01, str(camp_before) + " → " + str(camp["book_sum"]))
check("٤-ج دفتر الاشتراك ما اتغيرش بالقيد ده", sub_after["book_sum"] == sub_before["book_sum"], str(sub_before["book_sum"]) + " → " + str(sub_after["book_sum"]))
check("٤-د فلوس اشتراك الفرد ما اتغيرتش", sql("select coalesce(paid::text,'0') from members where id = " + str(MEMBER)) == member_paid_before)
check("٤-هـ دفتر المعسكر بيتطابق مع قيوده (القيد اليدوي بلا دفعة)", camp["diff_linked_vs_book"] == camp["unlinked_sum"], str(camp["diff_linked_vs_book"]) + " vs " + str(camp["unlinked_sum"]))

# تنضيف: الفرد التجريبي وقيوده ودفعته
sql("delete from rel_cash where payment_id in (select id from rel_payment where member_id = %d)" % MEMBER)
sql("delete from rel_payment where member_id = %d" % MEMBER)
sql("delete from rel_member_fee where member_id = %d" % MEMBER)
sql("delete from members where id = %d" % MEMBER)
sql("delete from rel_cash where note like '%فحص الثوابت%'")
check("عدد الأفراد رجع ٢٥٨١ بعد تنضيف صف الفحص", sql("select count(*) from members") == "2581", sql("select count(*) from members"))

print("SUMMARY pass=%d fail=%d" % (C.P, C.F))
raise SystemExit(0 if C.F == 0 else 1)
