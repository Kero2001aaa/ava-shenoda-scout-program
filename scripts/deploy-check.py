#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٩.١.٢: قائمة النشر — نتأكد إنها مطابقة للكود فعلاً، ومفهومة، ومفيش فيها أسرار.
  python3 scripts/deploy-check.py
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "docs", "DEPLOY-CHECKLIST.md")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""), flush=True)


doc = open(DOC, encoding="utf-8").read() if os.path.exists(DOC) else ""
chk("القايمة موجودة", bool(doc), DOC)
srv = open(os.path.join(ROOT, "server.js"), encoding="utf-8").read()
idx = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()

envs = sorted(set(re.findall(r"process\.env\.([A-Z_0-9]{3,})", srv)))
missing = [e for e in envs if e not in doc]
chk("كل متغيّر بيئة في الكود مذكور في القايمة", not missing, (envs, missing))

for cmd in ("scripts/run-tests.py", "scripts/backup.sh", "scripts/restore-accept.py", "scripts/db-snapshot.py", "/api/health", "/api/backup/restore"):
    chk("القايمة بتذكر " + cmd, cmd in doc, "")

for sec in ("قبل النشر", "خطوات النشر", "بعد النشر", "الرجوع للخلف", "موافقة Kero"):
    chk("فيها قسم: " + sec, sec in doc, "")

n = len(glob.glob(os.path.join(ROOT, "migrations-*.sql")))
ar = str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
chk("عدد الميجريشنز في القايمة = الموجود فعلاً", (ar + " ملف") in doc, (n, ar))

chk("بتقول صريح إن مفيش نشر من غير موافقة", "مفيش أي نشر بيحصل من غير كلمة Kero" in doc, "")
chk("بتشرح الرجوع للخلف بالاسترجاع", "استرجاع" in doc and "Rollback" in doc, "")
chk("بتذكر فحص الصحة بعد النشر", "status: ok" in doc, "")

# أسرار: ممنوع أي رابط بكلمة سر أو توكن
bad = []
for pat in (r"postgres(ql)?://[^\s`)]*:[^\s@`)]+@", r"sk-[A-Za-z0-9]{10,}", r"ghp_[A-Za-z0-9]{20,}", r"[A-Fa-f0-9]{40,}"):
    if re.search(pat, doc):
        bad.append(pat)
chk("مفيش أي سر أو توكن في القايمة", not bad, bad)
chk("بتقول إن كلمة السر تتحط في إعدادات الاستضافة", "إعدادات الاستضافة" in doc, "")

# الترتيب الأبجدي مذكور
chk("بتقول إن الميجريشنز بالترتيب الأبجدي", "الترتيب الأبجدي" in doc, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
