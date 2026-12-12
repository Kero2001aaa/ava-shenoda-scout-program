#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٠.١.٤ و٠.١.٥: جرد الصلاحيات وخريطة الشاشات — مطابقين للكود، مش مكتوبين بالإيد.
  python3 scripts/inventory-check.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""))


app = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
idx = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
smap = open(os.path.join(ROOT, "docs", "SCREEN-MAP.md"), encoding="utf-8").read()
perms = open(os.path.join(ROOT, "docs", "PERMISSIONS.md"), encoding="utf-8").read()

names = dict(re.findall(r"(\w+):\s*'([^']+)'", re.search(r"const NAMES = \{(.*?)\};", app, re.S).group(1)))
need = dict(re.findall(r"(\w+):\s*'([^']+)'", re.search(r"const NEED = \{(.*?)\};", app, re.S).group(1)))
acts = re.findall(r'"([a-z_]+)"', re.search(r"var KNOWN_ACTS = \[(.*?)\];", idx).group(1))

# ٠.١.٥ خريطة الشاشات
chk("خريطة الشاشات موجودة", bool(smap), "")
chk("عدد الشاشات في الخريطة = الكود", ("**عدد الشاشات:** %d" % len(names)) in smap, len(names))
missing = [n for n in names.values() if n not in smap]
chk("كل شاشة في الكود موجودة في الخريطة", not missing, missing[:4])
wrong = []
for k, n in names.items():
    if k in need:
        row = re.search(r"\| %s \| `%s` \| ([a-z_]+)" % (re.escape(n), re.escape(k)), smap)
        if not row or row.group(1) != need[k]:
            wrong.append((k, need.get(k)))
chk("صلاحية كل شاشة في الخريطة = الكود", not wrong, wrong[:4])
chk("الخريطة بتقول إن الصلاحية بتتحقق على السيرفر", "على السيرفر" in smap, "")

# ٠.١.٤ جرد الصلاحيات
chk("مصفوفة الصلاحيات موجودة", bool(perms), "")
chk("عدد القدرات في الكود ١٥", len(acts) == 15, len(acts))
miss_a = [a for a in acts if ("`%s`" % a) not in perms]
chk("كل قدرة في الكود مذكورة في المصفوفة", not miss_a, miss_a)
chk("المصفوفة بتقول إن القيم تلاتة (none/view/edit)", all(v in perms for v in ("none", "view", "edit")), "")
chk("المصفوفة بتذكر اعتماد الرجوع", "store_approve" in perms, "")
chk("المصفوفة بتذكر إن البوابة واحدة على كل مسار", "بوابة" in perms, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
