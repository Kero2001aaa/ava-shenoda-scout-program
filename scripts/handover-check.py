#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٩.٢.٣: مستند التسليم — كل ملف بيشاور عليه موجود، وكل مهمة صيانة ليها أداة حقيقية.
  python3 scripts/handover-check.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "docs", "HANDOVER.md")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""))


doc = open(DOC, encoding="utf-8").read() if os.path.exists(DOC) else ""
chk("مستند التسليم موجود", bool(doc), DOC)

for f in ("docs/EXECUTION-LEDGER.md", "docs/PLAN-AUDIT.csv", "docs/DEPLOY-CHECKLIST.md", "docs/CAPTAIN-GUIDE.md",
          "docs/PERMISSIONS.md", "docs/PERF-BASELINE.md", "docs/OPEN-GAPS.md"):
    chk("بيشاور على " + f, f in doc and os.path.exists(os.path.join(ROOT, f)), "")

for s in ("scripts/local-test-db.py", "scripts/run-tests.py", "scripts/restore-accept.py", "scripts/deploy-check.py"):
    chk("أداة الصيانة موجودة: " + s, s in doc and os.path.exists(os.path.join(ROOT, s)), "")

chk("بيشرح النسخة اليومية", "٤ الفجر" in doc and "١٤" in doc, "")
chk("بيشرح فحص الصحة", "/api/health" in doc and "degraded" in doc, "")
chk("بيشرح كود الخطأ", "[error]" in doc and "كود الخطأ" in doc, "")
chk("فيه جدول صيانة دورية", "الصيانة الدورية" in doc, "")
chk("فيه قاعدة الموافقة قبل النشر", "من غير كلمة Kero" in doc, "")
chk("بيذكر الفجوات المفتوحة", "G-3" in doc and "G-4" in doc, "")
chk("بيذكر رابط المتابعة", "kero2001aaa.github.io/scout-progress" in doc, "")
chk("بيقول إن التجربة على قاعدة معزولة", "قاعدة معزولة" in doc, "")
chk("مفيش أسرار", not re.search(r"postgres(ql)?://[^\s`)]*:[^\s@`)]+@|sk-[A-Za-z0-9]{10,}|[A-Fa-f0-9]{40,}", doc), "")
chk("مفيش أرقام موبايل حقيقية", not re.search(r"\b01[0-9]{9}\b", doc), "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
