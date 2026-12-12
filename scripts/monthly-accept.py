#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٧.١.٢: التقرير الشهري المجمّع — أرقامه من نفس مصادر الشاشة، و.docx سليم، وصلاحيات.

قراءة بس. بيقارن أرقام التقرير مع استعلامات القاعدة مباشرة.
  python3 scripts/monthly-accept.py
"""
import io, json, re, subprocess, sys, urllib.request, urllib.error, zipfile

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def raw(path, who="admin"):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e:
        try:
            return e.code, e.read(), dict(e.headers)
        except Exception:
            return e.code, b"", {}


def js(path, who="admin"):
    st, b, h = raw(path, who)
    try:
        return st, json.loads(b.decode() or "{}")
    except Exception:
        return st, {}


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


MONTH = "2026-12"
START, END = MONTH + "-01", "2027-01-01"

st, j = js("/api/export/monthly?month=%s&format=json" % MONTH)
chk("معاينة الشهر: 200", st == 200, st)
chk("الشهر اللي رجع هو المطلوب", j.get("month") == MONTH, j.get("month"))

pay_n = psql("SELECT COUNT(*) FROM rel_payment WHERE voided::text='0' AND ts >= '%s' AND ts < '%s'" % (START, END))
pay_t = psql("SELECT COALESCE(SUM(amount),0) FROM rel_payment WHERE voided::text='0' AND ts >= '%s' AND ts < '%s'" % (START, END))
chk("عدد دفعات الشهر مطابق للقاعدة", int((j.get("payments") or {}).get("n") or -1) == int(pay_n), (pay_n, (j.get("payments") or {}).get("n")))
chk("إجمالي محصّل الشهر مطابق للقاعدة",
    abs(float((j.get("payments") or {}).get("total") or 0) - float(pay_t)) < 0.01, (pay_t, (j.get("payments") or {}).get("total")))

att_m = psql("SELECT COUNT(DISTINCT meeting_date) FROM rel_attendance WHERE meeting_date >= '%s' AND meeting_date < '%s'" % (START, END))
att_r = psql("SELECT COUNT(*) FROM rel_attendance WHERE meeting_date >= '%s' AND meeting_date < '%s'" % (START, END))
meet_api = (j.get("attendance") or {}).get("meetings")
chk("اجتماعات الشهر مطابقة للقاعدة", meet_api is not None and int(meet_api) == int(att_m), (att_m, meet_api))
rec_api = (j.get("attendance") or {}).get("records")
chk("تسجيلات الحضور مطابقة للقاعدة", rec_api is not None and int(rec_api) == int(att_r), (att_r, rec_api))

mem_n = psql("SELECT COUNT(*) FROM members")
chk("عدد الأفراد مطابق", int((j.get("members") or {}).get("n") or -1) == int(mem_n), (mem_n, (j.get("members") or {}).get("n")))
by_sum = sum(float(x.get("total") or 0) for x in (j.get("payments") or {}).get("bySector") or [])
chk("مجموع القطاعات = إجمالي الشهر", abs(by_sum - float((j.get("payments") or {}).get("total") or 0)) < 0.01, (by_sum, (j.get("payments") or {}).get("total")))

# الشهر الفاضي
st, j2 = js("/api/export/monthly?month=2025-01&format=json")
chk("شهر مفيهوش بيانات: بيرجع أصفار مش خطأ", st == 200 and (j2.get("payments") or {}).get("n") == 0, (st, (j2.get("payments") or {}).get("n")))

# التحقق من الشهر
for bad_m in ["2026-13", "2026-00", "abc"]:
    st, b, h = raw("/api/export/monthly?month=%s" % bad_m)
    chk("شهر غلط (%s): مرفوض 400" % bad_m, st == 400, st)

# الملف
st, body, h = raw("/api/export/monthly?month=%s" % MONTH)
chk("تنزيل تقرير الشهر: 200", st == 200, st)
chk("النوع .docx", "wordprocessingml.document" in (h.get("content-type") or "").lower(), h.get("content-type"))
z = None
try:
    z = zipfile.ZipFile(io.BytesIO(body))
except Exception as e:
    chk("الملف ZIP سليم", False, e)
if z:
    chk("الملف ZIP سليم", z.testzip() is None, len(body))
    xml = z.read("word/document.xml").decode("utf-8")
    chk("فيه عنوان الشهر", "التقرير الشهري" in xml and MONTH in xml, True)
    chk("فيه جدولين (دفعات وحضور)", xml.count("<w:tbl>") == 2, xml.count("<w:tbl>"))
    doc_nums = [int(x) for x in re.findall(r"<w:t[^>]*>(\d+)</w:t>", xml)]
    chk("عدد الدفعات مطابق في الملف", int((j.get("payments") or {}).get("n") or 0) in doc_nums, doc_nums[:8])
    chk("إجمالي الشهر مطابق في الملف", int((j.get("payments") or {}).get("total") or 0) in doc_nums, doc_nums[:8])

# الصلاحيات
st, b, h = raw("/api/export/monthly?month=%s" % MONTH, "view")
chk("دور عرض فقط: التقرير ممنوع 403", st == 403, st)
st, b, h = raw("/api/export/monthly?month=%s&format=json" % MONTH, "none")
chk("بدون صلاحيات: التقرير ممنوع 403", st == 403, st)

# الشاشة
rq = urllib.request.Request(BASE + "/app/admin.html")
with urllib.request.urlopen(rq, timeout=20) as r:
    html = r.read().decode("utf-8", "replace")
chk("شاشة الإدارة فيها اختيار الشهر وزرار التقرير",
    'id="mmonth"' in html and 'id="exportmonth"' in html and 'id="m-total"' in html, True)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
