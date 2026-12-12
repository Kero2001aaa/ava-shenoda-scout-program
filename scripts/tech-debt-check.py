#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٠.٢.٤: سجل الدين التقني — كل بند له حالة ومرجع لملف/فحص موجود فعلاً.
  python3 scripts/tech-debt-check.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "docs", "TECH-DEBT.md")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""))


doc = open(DOC, encoding="utf-8").read() if os.path.exists(DOC) else ""
chk("السجل موجود", bool(doc), DOC)
rows = re.findall(r"\| (T-\d+) \| ([^|]+)\| ([^|]+)\| ([^|]+)\| ([^|]+)\|", doc)
chk("فيه ١٠ بنود على الأقل", len(rows) >= 10, len(rows))
chk("كل بند له رقم مميز", len({r[0] for r in rows}) == len(rows), len(rows))

for rid, risk, impact, state, ref in rows:
    chk("البند " + rid + " له تأثير مكتوب", impact.strip() not in ("", "—"), impact.strip()[:30])
    chk("البند " + rid + " له حالة", state.strip() not in ("", "—"), state.strip()[:30])

refs = set()
for r in rows:
    for m in re.findall(r"`([^`]+)`", r[4]):
        refs.add(m)
# بنتحقق من الملفات بس: المسارات (/api/...) وأسماء الدوال مش ملفات
file_refs = [x for x in refs if ("/" in x and "." in x.split("/")[-1]) or x.endswith((".md", ".py", ".js", ".css", ".csv", ".sql"))]
missing = [x for x in file_refs if not os.path.exists(os.path.join(ROOT, x))]
chk("كل مرجع في السجل موجود فعلاً", not missing, missing[:4])
chk("السجل بيشاور على فحص استرجاع", any("restore-accept" in x for x in refs), "")
chk("السجل بيشاور على فحص النشر", any("deploy-check" in x for x in refs), "")
chk("السجل بيشاور على فحص التنقّل", any("nav-accept" in x for x in refs), "")
chk("فيه بنود مفتوحة معروضة بصراحة", "مفتوحة" in doc, "")
chk("فيه قاعدة إن أي خطر جديد يتكتب هنا", "أي خطر جديد" in doc, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
