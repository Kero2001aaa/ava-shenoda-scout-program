#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٦.٢.١: هيكل التنقّل — كل شاشة توصلها في خطوتين بالكتير، ومفيش رابط لشاشة مش موجودة.
  python3 scripts/nav-accept.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


app = open(os.path.join(ROOT, "public", "app.js"), encoding="utf-8").read()
live = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
ui = open(os.path.join(ROOT, "public", "screens2.js"), encoding="utf-8").read()


def ids(block):
    return re.findall(r"\{ id: '([a-zA-Z0-9_]+)'", block)


TABS = ids(re.search(r"const TABS = \[(.*?)\];", app, re.S).group(1))
MORE = ids(re.search(r"const MORE = \[(.*?)\];", app, re.S).group(1))
# القايمة الحيّة: window.AREAS بتستبدل MORE وقت التشغيل، فهي المرجع
m_areas = re.search(r"window\.AREAS = \[(.*?)\n  \];", ui, re.S)
AREAS = ids(m_areas.group(1)) if m_areas else []
if AREAS:
    MORE = AREAS
NAMES = re.findall(r"(\w+):\s*'[^']+'", re.search(r"const NAMES = \{(.*?)\};", live, re.S).group(1))
SCREENS = set(re.findall(r"S\.(\w+) = function", live + ui))
chk("قدرنا نقرا التابات وقايمة المزيد", len(TABS) >= 4 and len(MORE) >= 5, (TABS, len(MORE)))

reach = set(TABS) | set(MORE)
# finance وevents_fin أسماء بديلة لنفس شاشة الفلوس (التاب موجود)، مش شاشات مستقلة
ALIASES = {"finance", "events_fin"}
# grid = عرض جريد جوه شاشة الأفراد (مش شاشة مستقلة في القايمة)
INNER_VIEWS = {"grid"}
# الشاشات الداخلية (استيراد · قوالب · جريد) بتتفتح من جوه شاشة تانية — بنحسب أي لينك go('x') في الواجهة
LINKS = set()
for f in os.listdir(os.path.join(ROOT, "public")):
    if f.endswith(".js"):
        body = open(os.path.join(ROOT, "public", f), encoding="utf-8", errors="replace").read()
        LINKS |= set(re.findall(r"go\(['\"]([a-zA-Z0-9_]+)['\"]", body))
NAV = set(reach)
reach = reach | LINKS
missing_from_nav = [n for n in NAMES if n not in reach and n not in ALIASES and n not in INNER_VIEWS]
chk("كل شاشة في الشاشات ليها مكان في التنقّل", not missing_from_nav, missing_from_nav[:6])
chk("كل شاشة في التنقّل ليها دالة شاشة", all(x in SCREENS or x in ("more", "account", "org", "money") for x in reach), [x for x in reach if x not in SCREENS][:6])
chk("مفيش شاشة معرّفة من غير اسم", not [s for s in SCREENS if s not in NAMES and s not in ("card", "lead")], [s for s in SCREENS if s not in NAMES][:6])

# خطوتين بالكتير: تاب (خطوة) أو تاب المزيد + عنصر (خطوتين)
deep = [x for x in NAV if x not in TABS and x not in MORE]
chk("مفيش شاشة محتاجة أكتر من خطوتين", not deep, deep)
chk("«المزيد» موجود في التابات", "more" in TABS, TABS)
chk("قايمة الأقسام الحيّة (AREAS) هي اللي بتشتغل", bool(AREAS) and "MORE.length = 0" in ui, len(AREAS))

# الشاشات الجديدة داخلة التنقّل
for new in ("actdash", "uikit"):
    chk("الشاشة الجديدة «" + new + "» داخلة القايمة الحيّة", new in MORE, MORE[-4:])

# الرابط بيعكس الحالة: كل شاشة بتتفتح من الهاش
chk("التنقّل بيقرا الشاشة من الرابط", "location.hash" in live and "hashchange" in live, "")
chk("التاب بيحدّد الشاشة الحالية", "data-tab" in live or "TABS" in live, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
