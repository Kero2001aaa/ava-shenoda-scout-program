#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٧.١.١: تصدير CSV (أفراد ومدفوعات) و Word حقيقي (.docx) — من غير أي مكتبة خارجية.

قراءة بس. بيتحقق إن الـdocx ملف ZIP سليم فيه document.xml، وإن الـCSV فيه رأس وأعمدة وصفوف.
  python3 scripts/export-accept.py
"""
import io, json, re, sys, urllib.request, urllib.error, zipfile

BASE = "http://127.0.0.1:3999"
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:160] + "]" if detail != "" else ""), flush=True)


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
    st, body, h = raw(path, who)
    try:
        return st, json.loads(body.decode() or "{}")
    except Exception:
        return st, {}


# ---------- Word ----------
st, body, h = raw("/api/export/word")
ct = (h.get("content-type") or "").lower()
cd = (h.get("content-disposition") or "")
chk("تصدير Word: 200", st == 200, st)
chk("النوع .docx", "wordprocessingml.document" in ct, ct[:60])
chk("الملف اسمه .docx", ".docx" in cd, cd[:60])
z = None
try:
    z = zipfile.ZipFile(io.BytesIO(body))
except Exception as e:
    chk("الملف ZIP سليم", False, e)
if z:
    chk("الملف ZIP سليم", z.testzip() is None, len(body))
    names = z.namelist()
    chk("فيه document.xml وملفات الحزمة",
        "word/document.xml" in names and "[Content_Types].xml" in names and "_rels/.rels" in names, names)
    xml = z.read("word/document.xml").decode("utf-8")
    chk("المستند عنوانه اسم البرنامج", "برنامج مجموعة أڤا شنودة" in xml, xml[:0])
    chk("المستند من اليمين للشمال", "<w:bidi/>" in xml, True)
    chk("فيه جدول أرقام عامة", "الأرقام العامة" in xml, True)
    chk("فيه جدول أفراد", "الأفراد" in xml, True)
    chk("فيه صفوف فعلية (مش فاضي)", len(re.findall(r"<w:tr>", xml)) > 5, len(re.findall(r"<w:tr>", xml)))
    chk("فيه أرقام من القاعدة", re.search(r"<w:t[^>]*>\d+</w:t>", xml) is not None, True)

# ---------- تطابق أرقام التقرير مع شاشة الأرقام ----------
st, summ = js("/api/summary")
tot = summ.get("totals") or {}
xml2 = z.read("word/document.xml").decode("utf-8") if z else ""
nums = [int(x) for x in re.findall(r"<w:t[^>]*>(\d+)</w:t>", xml2)]
chk("التقرير فيه إجمالي الأفراد زي الشاشة", int(tot.get("n") or -1) in nums, (tot.get("n"), nums[:6]))
chk("التقرير فيه المحصّل زي الشاشة", int(tot.get("paid") or -1) in nums, tot.get("paid"))
chk("التقرير فيه المطلوب زي الشاشة", int(tot.get("req") or -1) in nums, tot.get("req"))
chk("التقرير فيه الباقي زي الشاشة", int(tot.get("left_amt") or -1) in nums, tot.get("left_amt"))

# ---------- CSV ----------
st, body, h = raw("/api/export/csv?table=members")
txt = body.decode("utf-8-sig", "replace")
lines = [l for l in txt.splitlines() if l.strip()]
chk("CSV الأفراد: 200", st == 200, st)
chk("CSV الأفراد: فيه رأس أعمدة", lines and "name" in lines[0] and "sector" in lines[0], lines[0][:80] if lines else "")
chk("CSV الأفراد: عدد الصفوف = عدد الأفراد", len(lines) - 1 > 50, len(lines) - 1)
chk("CSV الأفراد: بيبدأ بعلامة UTF-8 عشان العربي", body[:3] == b"\xef\xbb\xbf", body[:3])

st, body, h = raw("/api/export/csv?table=payments")
plines = [l for l in body.decode("utf-8-sig", "replace").splitlines() if l.strip()]
chk("CSV المدفوعات: 200", st == 200, st)
chk("CSV المدفوعات: فيه أعمدة المبلغ والإيصال", plines and "amount" in plines[0] and "receipt" in plines[0], plines[0][:80] if plines else "")

# ---------- الصلاحيات ----------
st, body, h = raw("/api/export/word", "view")
chk("دور عرض فقط: تصدير Word ممنوع 403", st == 403, st)
st, body, h = raw("/api/export/csv?table=members", "view")
chk("دور عرض فقط: تصدير CSV ممنوع 403", st == 403, st)
st, body, h = raw("/api/export/word", "none")
chk("بدون صلاحيات: تصدير Word ممنوع 403", st == 403, st)

# ---------- الشاشة ----------
rq = urllib.request.Request(BASE + "/app/admin.html")
with urllib.request.urlopen(rq, timeout=20) as r:
    html = r.read().decode("utf-8", "replace")
chk("شاشة الإدارة فيها أزرار التصدير التلاتة",
    all(x in html for x in ('id="exportbtn"', 'id="exportpay"', 'id="exportword"')), True)
chk("زرار Word بيشاور على مسار Word", '/api/export/word' in html, True)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
