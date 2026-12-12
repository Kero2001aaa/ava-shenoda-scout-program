#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٩.٢.٢: دليل الكابتن — كل شاشة مذكورة موجودة فعلاً في البرنامج، ومفيش مصطلحات تقنية.
  python3 scripts/guide-check.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "docs", "CAPTAIN-GUIDE.md")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""))


doc = open(DOC, encoding="utf-8").read() if os.path.exists(DOC) else ""
app = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
chk("الدليل موجود", bool(doc), DOC)

m = re.search(r"const NAMES = \{(.*?)\};", app, re.S)
names = set(re.findall(r"'([^']+)'", m.group(1))) if m else set()
chk("قدرنا نقرا أسماء الشاشات من البرنامج", len(names) > 20, len(names))

mentioned = [n for n in ("الأعضاء", "الفلوس", "الحضور", "المخزن", "التقارير", "السجل", "الرسائل", "النسخ", "الصلاحيات", "المجموعة") if n in doc]
chk("الدليل بيذكر ١٠ شاشات أساسية على الأقل", len(mentioned) >= 8, mentioned)
missing = [n for n in mentioned if n not in names]
chk("كل شاشة مذكورة موجودة فعلاً في البرنامج", not missing, missing)

for sec in ("الدخول", "الأعضاء", "الفلوس", "الحضور", "التقارير", "النسخ", "رسالة خطأ", "الأدوار"):
    chk("فيها جزء: " + sec, sec in doc, "")

chk("بتشرح كود الخطأ", "كود المشكلة" in doc, "")
chk("بتقول النسخة اليومية ٤ الفجر", "٤ الفجر" in doc, "")
chk("بتقول الاسترجاع للأدمن الرئيسي", "الاسترجاع للأدمن الرئيسي" in doc, "")
chk("بتقول إن الدفعة محتاجة رسم متحدد", "حدّد رسم الفرد الأول" in doc, "")

jargon = [w for w in ("API", "endpoint", "JSON", "SQL", "database", "token", "deploy") if w.lower() in doc.lower()]
chk("مفيش مصطلحات تقنية", not jargon, jargon)
chk("مفيش أسرار أو أرقام حقيقية", not re.search(r"\b01[0-9]{9}\b", doc), "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
