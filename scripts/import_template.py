#!/usr/bin/env python3
"""استيراد «قالب الأفراد» — نسخ بالحرف، من غير اختراع ولا تصحيح.

- المدخل: CSV مصدّر من الشيت (١٩ عمود بالعناوين اللي في القالب).
- الافتراضي dry-run: بيقرا ويقول هيعمل إيه، ومبيكتبش حاجة.
- --apply بيكتب على قاعدة اللي بيتكلم معاها (BASE) — بيتشغل على الاختبار الأول.
- أي خلية بتتنسخ زي ما هي. مفيش دمج ميلاد، مفيش تحويل أرقام، مفيش تصحيح مرحلة.
"""
import argparse, csv, json, os, sys, urllib.error, urllib.request

HEADERS = ["القطاع", "Gender", "الحالة", "الاسم", "الرقم القومي", "تليفون 1", "تليفون 2", "تليفون 3",
           "يوم الميلاد", "شهر الميلاد", "سنة الميلاد", "المدرسة", "المرحلة", "المنطقة",
           "العنوان بالتفصيل", "اللوكيشن", "أب الاعتراف", "أمراض", "ملاحظات"]

MAP = {  # عمود الشيت → حقل الفرد في التطبيق
    "القطاع": "sector", "Gender": "gender", "الحالة": "status", "الاسم": "name",
    "الرقم القومي": "nid", "تليفون 1": "phone1", "تليفون 2": "phone2", "تليفون 3": "phone3",
    "يوم الميلاد": "birth_day", "شهر الميلاد": "birth_month", "سنة الميلاد": "birth_year",
    "المدرسة": "school", "المرحلة": "stage", "المنطقة": "area", "العنوان بالتفصيل": "address",
    "اللوكيشن": "location", "أب الاعتراف": "confessor", "أمراض": "health", "ملاحظات": "notes",
}


def api(base, path, method="GET", body=None, tok=None):
    req = urllib.request.Request(base + path, method=method,
        headers={"x-scout-session": tok or "", "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("--base", default=os.environ.get("BASE", "http://127.0.0.1:3999"))
    ap.add_argument("--token", default="/tmp/tok_test.txt")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--report", default="")
    a = ap.parse_args()
    tok = open(a.token).read().strip()

    with open(a.csv_path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    if not rows:
        sys.exit("الملف فاضي")
    head = [h.strip() for h in rows[0]]
    if head != HEADERS:
        missing = [h for h in HEADERS if h not in head]
        extra = [h for h in head if h not in HEADERS]
        sys.exit("عناوين الشيت مش مطابقة للقالب. ناقص: %s · زايد: %s" % (missing, extra))

    st, pub = api(a.base, "/api/sectors-public")
    ladder = (pub or {}).get("stageLadder") or {}
    sectors = set((pub or {}).get("sectors") or [])

    existing = {}
    try:
        import subprocess
        uri = open("/tmp/test_uri.txt").read().strip()
        out = subprocess.run(["psql", uri, "-tAc", "select id, nid, name from members"], capture_output=True, text=True).stdout
        for line in out.strip().split("\n"):
            if not line.strip():
                continue
            parts = line.split("|")
            if len(parts) >= 2 and parts[1].strip():
                existing[parts[1].strip()] = parts[2] if len(parts) > 2 else ""
    except Exception as e:
        print("تنبيه: مقدرتش أقرأ الأرقام القومية الموجودة (%s)" % e)

    seen = {}
    report = []
    imported = 0
    for i, r in enumerate(rows[1:], start=2):
        if not any(str(c).strip() for c in r):
            continue
        r = r + [""] * (len(HEADERS) - len(r))
        rec = {MAP[h]: r[idx] for idx, h in enumerate(head) if h in MAP}
        issues = []
        nid = rec.get("nid", "").strip()
        if not rec.get("name", "").strip():
            issues.append("بدون اسم")
        if not rec.get("sector", "").strip():
            issues.append("قطاع فاضي")
        elif rec["sector"].strip() not in sectors:
            issues.append("قطاع مش في قايمة القطاعات: " + rec["sector"].strip())
        if not rec.get("stage", "").strip():
            issues.append("مرحلة فاضية")
        elif rec.get("sector", "").strip() in ladder and rec["stage"].strip() not in ladder[rec["sector"].strip()]:
            issues.append("مرحلة مش من سلم القطاع: " + rec["stage"].strip())
        if not nid:
            issues.append("بدون رقم قومي")
        elif nid in seen:
            issues.append("رقم قومي مكرر في الملف (صف %d)" % seen[nid])
        elif nid in existing:
            issues.append("رقم قومي موجود بالفعل لفرد: " + str(existing[nid]))
        if nid:
            seen[nid] = i
        blocked = any(x.startswith(("بدون اسم", "قطاع فاضي", "قطاع مش", "رقم قومي مكرر", "رقم قومي موجود")) for x in issues)
        if a.apply and not blocked:
            st, res = api(a.base, "/api/member/add", "POST", rec, tok)
            if st == 200 and res.get("ok"):
                imported += 1
            else:
                issues.append("رفض من التطبيق: " + str(res.get("error") or st))
        report.append({"row": i, "name": rec.get("name", ""), "nid": nid, "issues": issues, "blocked": blocked})

    total = len(report)
    print("صفوف في الملف: %d · اتستوردت: %d · فيها ملاحظات: %d · متوقفة: %d"
          % (total, imported, sum(1 for x in report if x["issues"]), sum(1 for x in report if x["blocked"])))
    for x in report:
        if x["issues"]:
            print("  صف %d · %s · %s → %s" % (x["row"], x["name"] or "(بدون اسم)", x["nid"] or "(بدون رقم)", " · ".join(x["issues"])))
    if a.report:
        with open(a.report, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=1)
        print("التقرير: " + a.report)
    if not a.apply:
        print("(dry-run — مفيش أي كتابة)")


if __name__ == "__main__":
    main()
