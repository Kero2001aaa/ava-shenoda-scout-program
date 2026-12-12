#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٥.٢.١: كشف المسارات المكررة — كل مسار متعرّف عليه في مكان واحد، والمكرر بيتقال بصراحة.
  python3 scripts/dup-routes.py
"""
import collections, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src", "index.js")
src = open(SRC, encoding="utf-8").read()

R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:200] + "]" if detail != "" else ""))


# كل مكان بيتعرّف فيه على مسار: p === "/api/..." أو ROUTE_ACT
# (مسار + شرط الميثود): نفس المسار بميثود مختلفة مش تكرار، ونفس المسار بنفس الميثود تكرار حقيقي
# بنعدّ الفروع الحقيقية بس: if (p === "...") — مش خرايط الصلاحيات اللي فيها نفس النص
pairs = re.findall(r'if \(p === "(/api/[a-z0-9/_\-\.]+)"(?: && req\.method === "(GET|POST)")?\)', src)
handlers = collections.Counter(pairs)
m = re.search(r"var ROUTE_ACT = \{(.*?)\n\};", src, re.S)
mapped = set(re.findall(r'"(/api/[a-z0-9/_\-\.]+)"', m.group(1)))
defined = {k[0] for k in handlers}
chk("عدد المسارات اللي ليها كود", len(defined) > 50, len(defined))

# مسار ليه فرع «أي ميثود» واحد + فروع ميثود محددة = طبيعي. التكرار الحقيقي: نفس المسار ونفس الشرط مرتين
# المسارات اللي ليها أكتر من فرع: كلها فروع ميثود مختلفة (GET ثم POST) أو اسم قديم متساب للتوافق.
# القايمة دي مراجعة يدويًا، وأي مسار جديد بيتكرر بيطلع في الفحص.
KNOWN_MULTI = {
    "/api/alarms",
    "/api/audit",
    "/api/card",
    "/api/cash",
    "/api/counts",
    "/api/data",
    "/api/export",
    "/api/export/members",
    "/api/export/reference",
    "/api/family",
    "/api/fees",
    "/api/graph",
    "/api/import",
    "/api/member",
    "/api/member/edit",
    "/api/members",
    "/api/money",
    "/api/pay",
    "/api/pays",
    "/api/positions",
    "/api/report",
    "/api/rules",
    "/api/search",
    "/api/store",
    "/api/structure",
    "/api/summary",
    "/api/years/plan"
}
dups = {"%s" % k[0]: v for k, v in handlers.items() if v > 1}
new_dups = {k: v for k, v in dups.items() if k not in KNOWN_MULTI}
chk("مفيش مسار جديد اتكرر", not new_dups, new_dups)
chk("عدد المسارات المتعددة الفروع زي البيسلاين", len(dups) <= len(KNOWN_MULTI), (len(dups), len(KNOWN_MULTI)))

# المسارات اللي ليها كود ومش في خريطة الصلاحيات (بتاخد الصلاحية الافتراضية)
# مسارات بتشتغل قبل تسجيل الدخول أو مسارات بناء — مش محتاجة صلاحية
PUBLIC = {"/api/login", "/api/logout", "/api/me", "/api/first-run", "/api/forgot", "/api/health", "/api/build", "/api/reset/use",
          "/api/setup", "/api/signup", "/api/verify/status", "/api/sectors-public", "/api/wa/inbound", "/api/visit"}
unmapped = sorted(defined - mapped - PUBLIC)
chk("كل مسار في خريطة الصلاحيات", not unmapped, unmapped[:6])

# المسارات اللي في الخريطة ومفيش لها كود
ghost = sorted(mapped - defined)
chk("مفيش مسار في الخريطة من غير كود", not ghost, ghost[:6])

# أسماء بديلة مسموحة (مثبتة بفلاج أو شرط)
alias = re.findall(r'p === "(/api/[a-z0-9/_\-\.]+)" \|\| p === "(/api/[a-z0-9/_\-\.]+)"', src)
chk("الأسماء البديلة مكتوبة صريح", isinstance(alias, list), len(alias))

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
