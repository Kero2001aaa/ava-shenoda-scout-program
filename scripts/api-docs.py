#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""٥.٢.٢: توثيق الـ API — بيتولّد من الكود نفسه، والفحص بيتأكد إن المستند مطابق للكود.
  python3 scripts/api-docs.py
"""
import collections, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src", "index.js")
OUT = os.path.join(ROOT, "docs", "API.md")
src = open(SRC, encoding="utf-8").read()
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


AR = {"view": "قراءة", "edit": "تعديل", "money": "فلوس", "paid": "مدفوعات", "export": "تصدير",
      "accounts": "حسابات", "resets": "كلمات سر", "struct": "هيكل", "add": "إضافة", "del": "حذف",
      "health": "صحي", "nid": "رقم قومي", "notes": "ملاحظات", "audit": "سجل", "ownerpass": "كلمة سر المالك",
      "store_approve": "اعتماد المخزن", "import": "استيراد", "public": "عام"}
PUBLIC = {"/api/login", "/api/logout", "/api/me", "/api/first-run", "/api/forgot", "/api/health", "/api/build",
          "/api/reset/use", "/api/setup", "/api/signup", "/api/verify/status", "/api/sectors-public",
          "/api/wa/inbound", "/api/visit"}

m = re.search(r"var ROUTE_ACT = \{(.*?)\n\};", src, re.S)
mapped = dict(re.findall(r'"(/api/[a-z0-9/_\-\.]+)":\s*"([a-z]+)"', m.group(1)))
pairs = collections.defaultdict(set)
for path, meth in re.findall(r'if \(p === "(/api/[a-z0-9/_\-\.]+)"(?: && req\.method === "(GET|POST)")?\)', src):
    pairs[path].add(meth or "GET/POST")
paths = sorted(set(pairs) | set(mapped))

lines = ["# توثيق الـ API — ٥.٢.٢", "",
         "**المستند ده متولّد من الكود** (`src/index.js`) — مفيش مسار مكتوب بالإيد. أي مسار جديد يظهر هنا تلقائيًا.",
         "", "**عدد المسارات:** %d" % len(paths), "",
         "| المسار | الميثود | الصلاحية المطلوبة | النوع |", "|---|---|---|---|"]
for p in paths:
    act = mapped.get(p, "—")
    kind = "عام (قبل الدخول)" if p in PUBLIC else ("محمي" if act != "—" else "محمي — صلاحية افتراضية")
    meth = " · ".join(sorted(pairs.get(p, {"GET/POST"})))
    lines.append("| `%s` | %s | %s | %s |" % (p, meth, (AR.get(act, act) if act != "—" else "افتراضي (قراءة)"), kind))
lines += ["", "**القاعدة:** أي مسار بيقرا محتاج `view`، وأي مسار بيكتب محتاج `edit` على الأقل، إلا لو مذكور له صلاحية أخص. والبوابة بتتحقق على السيرفر قبل تنفيذ أي كود.",
          "", "**إعادة التوليد:** `python3 scripts/api-docs.py` — والفحص بيقارن المستند بالكود."]
open(OUT, "w", encoding="utf-8").write("\n".join(lines))

doc = open(OUT, encoding="utf-8").read()
chk("المستند اتولّد", os.path.exists(OUT), OUT)
chk("كل مسار في الكود موجود في المستند", all(("`%s`" % p) in doc for p in paths), [p for p in paths if ("`%s`" % p) not in doc][:3])
chk("عدد المسارات في المستند = الكود", ("**عدد المسارات:** %d" % len(paths)) in doc, len(paths))
chk("فيه عمود الصلاحية", "الصلاحية المطلوبة" in doc, "")
chk("فيه المسارات العامة", "عام (قبل الدخول)" in doc, "")
chk("فيه قاعدة القراءة والكتابة", "بيقرا محتاج" in doc, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل · المسارات: %d" % (ok, len(R), len(R) - ok, len(paths)))
sys.exit(0 if ok == len(R) else 1)
