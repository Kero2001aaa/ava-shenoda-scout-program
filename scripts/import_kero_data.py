#!/usr/bin/env python3
"""استيراد تابات البيانات التلاتة (Data 1 · Data 2 · Data 3) لشيت Kero.

نسخ بالحرف: مفيش دمج، مفيش تصحيح، مفيش تخمين. الفاضي يفضل فاضي.
القطاع «براعم» جاي من اسم الملف مش من عمود. المرحلة مش بتتقرأ خالص (تابات الدرجات مش مقروءة).
"""
import argparse, json, os, subprocess, sys, urllib.error, urllib.request

SECTOR = "براعم"
TABS = [("Data 1", "/tmp/tab_Data_1.json"), ("Data 2", "/tmp/tab_Data_2.json"), ("Data 3", "/tmp/tab_Data_3.json")]
HEADER_ROW = 2  # العناوين في الصف التاني، البيانات من الصف التالت
COLS = {  # index في الصف → حقل التطبيق
    2: "gender", 3: "name", 4: "phone1", 5: "phone2", 6: "phone3",
    7: "birth_day", 8: "birth_month", 9: "birth_year",
    10: "school", 11: "confessor", 12: "area", 13: "address", 14: "hobbies", 15: "health",
}


def api(base, path, method="GET", body=None, tok=None):
    req = urllib.request.Request(base + path, method=method,
        headers={"x-scout-session": tok or "", "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def cell(row, j):
    if j >= len(row) or row[j] is None:
        return ""
    return str(row[j])  # من غير strip: القيمة زي ما هي


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=os.environ.get("BASE", "http://127.0.0.1:3999"))
    ap.add_argument("--token", default="/tmp/tok_test.txt")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--report", default="/tmp/import_kero_report.json")
    a = ap.parse_args()
    tok = open(a.token).read().strip()

    per_tab, rows = {}, []
    for name, path in TABS:
        d = json.load(open(path, encoding="utf-8"))
        v = d.get("values") or []
        body = v[HEADER_ROW:]
        got = 0
        for i, r in enumerate(body, start=HEADER_ROW + 1):
            if not any(str(c or "").strip() for c in r):
                continue
            rec = {f: cell(r, j) for j, f in COLS.items()}
            if not rec.get("name", "").strip():
                continue
            rec["sector"] = SECTOR
            rec["_tab"] = name
            rec["_row"] = i
            rows.append(rec)
            got += 1
        per_tab[name] = got

    uri = open("/tmp/test_uri.txt").read().strip()
    existing = {}
    out = subprocess.run(["psql", uri, "-tAc", "select coalesce(nid,''), name from members where coalesce(btrim(nid),'') <> ''"],
                         capture_output=True, text=True).stdout
    for line in out.strip().split("\n"):
        if "|" in line:
            nid, nm = line.split("|", 1)
            if nid.strip():
                existing[nid.strip()] = nm

    imported, stopped, notes = 0, [], []
    phones = {}
    for rec in rows:
        if rec.get("phone1", "").strip():
            phones.setdefault(rec["phone1"].strip(), []).append(rec["name"].strip())
    for rec in rows:
        issues = []
        nid = rec.get("nid", "").strip()
        if not nid:
            issues.append("بدون رقم قومي")
        elif nid in existing:
            issues.append("رقم قومي موجود بالفعل: " + existing[nid])
            stopped.append({"tab": rec["_tab"], "row": rec["_row"], "name": rec["name"], "why": issues[-1]})
            continue
        if not rec.get("stage", "").strip():
            issues.append("بدون مرحلة")
        if a.apply:
            st, res = api(a.base, "/api/member/add", "POST", rec, tok)
            if st == 200 and res.get("ok"):
                imported += 1
            else:
                stopped.append({"tab": rec["_tab"], "row": rec["_row"], "name": rec["name"], "why": "رفض: " + str(res.get("error") or st)})
                continue
        notes.append({"tab": rec["_tab"], "row": rec["_row"], "name": rec["name"], "issues": issues})

    dup = {p: n for p, n in phones.items() if len(n) > 1}
    report = {"per_tab": per_tab, "rows": len(rows), "imported": imported, "stopped": stopped,
              "notes": notes, "dup_phones": dup}
    json.dump(report, open(a.report, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("لكل تاب:", per_tab)
    print("صفوف: %d · اتستوردت: %d · اتوقفت: %d" % (len(rows), imported, len(stopped)))
    print("بدون رقم قومي: %d · بدون مرحلة: %d · تليفونات مكررة: %d"
          % (sum(1 for n in notes if "بدون رقم قومي" in n["issues"]),
             sum(1 for n in notes if "بدون مرحلة" in n["issues"]), len(dup)))
    if stopped:
        for x in stopped[:5]:
            print("  وقف:", x)
    if not a.apply:
        print("(dry-run — مفيش أي كتابة)")


if __name__ == "__main__":
    main()
