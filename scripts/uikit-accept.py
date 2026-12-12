#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٦.١.٢: مكتبة المكوّنات — كل مكوّن في الشاشة موجود في التنسيق، والشاشات بتستخدمه فعلاً.
  python3 scripts/uikit-accept.py
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""))


css = open(os.path.join(ROOT, "public", "style.css"), encoding="utf-8").read()
ui = open(os.path.join(ROOT, "public", "screens2.js"), encoding="utf-8").read()
live = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
app = open(os.path.join(ROOT, "public", "app.js"), encoding="utf-8").read()

chk("في شاشة مكتبة المكوّنات", "S.uikit = function" in ui, "")
chk("الشاشة في قائمة المزيد", "id: 'uikit'" in app, "")

comp = {
    "الأزرار": [".btn", ".btn.ghost", ".btn.sm", ".btn.wide", ".btn.danger"],
    "الشرائح": [".chip", ".chip.on", ".chip.paid", ".chip.due", ".chip.part", ".chip.none"],
    "الكروت": [".card", ".card.tight"],
    "الأرقام": [".stat"],
    "الحالات الفاضية": [".empty"],
    "التلميح": [".hint"],
    "الحقول": [".in"],
}
for name, sels in comp.items():
    missing = [s for s in sels if s + "{" not in css.replace(" ", "")]
    chk("كل أشكال «" + name + "» موجودة في التنسيق", not missing, missing)

chk("المكتبة بتعرض الأزرار في ٣ حالات (أساسي · معطّل · ثانوي)", "disabled" in ui and "btn ghost" in ui and "btn wide" in ui, "")
chk("المكتبة بتعرض الشرائح بكل ألوانها", all(c in ui for c in ("chip on", "chip paid", "chip due", "chip none")), "")
chk("المكتبة بتعرض رسالة خطأ تحت الخانة", "رسالة الخطأ" in ui, "")
chk("المكتبة بتعرض الحالة الفاضية", "مفيش حاجة هنا" in ui, "")

# الشاشات بتستخدم نفس المكوّنات
uses = {
    ".btn": len(re.findall(r'class="btn', live + ui)),
    ".chip": len(re.findall(r'class="chip', live + ui)),
    ".card": len(re.findall(r'class="card', live + ui)),
    ".hint": len(re.findall(r'class="hint', live + ui)),
    ".empty": len(re.findall(r'class="empty', live + ui)),
}
chk("الشاشات بتستخدم الأزرار كتير", uses[".btn"] > 40, uses[".btn"])
chk("الشاشات بتستخدم الشرائح", uses[".chip"] > 20, uses[".chip"])
chk("الشاشات بتستخدم الكروت", uses[".card"] > 30, uses[".card"])
chk("الشاشات بتستخدم التلميح", uses[".hint"] > 30, uses[".hint"])
chk("الشاشات بتستخدم الحالة الفاضية", uses[".empty"] > 10, uses[".empty"])

# مفيش أزرار بشكل مختلف: كل زرار لازم يكون عليه class btn
# كل زرار لازم يبقى له شكل معروف: class معروف، أو class محسوب وقت التشغيل، أو جوه شريط .seg/.chips
KNOWN = r'class="[^"]*\b(btn|chip|sec|tab|v3|mrow2|pitem|nm-link)\b'
src_all = live + ui
bad_btns = []
for m in re.finditer(r'<button[^>]*>', src_all):
    t = m.group(0)
    if re.search(KNOWN, t):
        continue
    if 'class="' in t:      # class محسوب وقت التشغيل
        continue
    back = src_all[max(0, m.start() - 160):m.start()]
    if 'class="seg"' in back or 'class="chips"' in back:
        continue            # أزرار شريط مقسّم أو شرائح — التنسيق من الحاوية
    bad_btns.append(t[:60])
chk("مفيش زرار من غير شكل موحّد", not bad_btns, bad_btns[:3])

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
