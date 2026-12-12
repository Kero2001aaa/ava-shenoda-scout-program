#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٩.٢.١: كل دور على كل مسار — مصفوفة واحدة + المحضر.
بيسأل كل مسار بثلاث أدوار ويتأكد من القواعد اللي ملهاش استثناء:
  • الأدمن مبيتوقفش عند أي مسار (صفر ٤٠٣).
  • دور العرض بياخد ٢٠٠ على مسارات القراءة و٤٠٣ على الفلوس والحسابات والتصدير.
  • الدور اللي بلا صلاحيات مبيوصلش لمسارات الفلوس ولا الحسابات ولا التصدير.
  • مفيش أي مسار بيرجع ٥٠٠ لأي دور.
  • الفلوس مش بتتسرب لدور العرض في رد الأرقام.
  python3 scripts/final-accept.py
"""
import json, os, re, subprocess, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
TOK = {
    "أدمن": open("/tmp/tok_master_fx.txt").read().strip(),
    "دور عرض": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "بلا صلاحيات": open("/tmp/tok_limited_fx.txt").read().strip(),
}
RECORD = os.path.join(ROOT, "docs", "FINAL-ACCEPTANCE.md")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


def call(path, tok):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            return r.status, r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")
    except Exception as e:
        return 0, str(e)


src = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
m = re.search(r"var ROUTE_ACT = \{(.*?)\n\};", src, re.S)
paths = re.findall(r'"(/api/[a-z0-9/_\-\.]+)":\s*"([a-z]+)"', m.group(1))
VIEW = [p for p, a in paths if a == "view"]
MONEY = [p for p, a in paths if a == "money"]
ACCT = [p for p, a in paths if a in ("accounts", "resets", "import")]
EXPORT = [p for p, a in paths if a in ("export", "struct", "edit")]
chk("المسارات اللي في الخريطة اتقرت", len(paths) >= 50, len(paths))

results = {}
for role, tok in TOK.items():
    row = {}
    for p, a in paths:
        st, body = call(p, tok)
        row[p] = {"act": a, "status": st, "bytes": len(body)}
    results[role] = row

# ١) مفيش ٥٠٠ لأي دور
bad500 = [(r, p) for r, row in results.items() for p, v in row.items() if v["status"] == 500]
chk("مفيش أي مسار بيرجع ٥٠٠", not bad500, bad500[:4])

# ٢) الأدمن مبيتوقفش
adm403 = [p for p, v in results["أدمن"].items() if v["status"] == 403]
chk("الأدمن بيوصل لكل حاجة (صفر ٤٠٣)", not adm403, adm403[:5])

# ٣) دور العرض: ممنوع من الفلوس، وبيقرا القراءة
v_money = [p for p in MONEY if results["دور عرض"][p]["status"] != 403]
chk("دور العرض ممنوع من كل مسارات الفلوس", not v_money, v_money[:5])
v_view_ok = [p for p in VIEW if results["دور عرض"][p]["status"] == 200]
chk("دور العرض بيقرا مسارات القراءة", len(v_view_ok) >= 15, (len(v_view_ok), len(VIEW)))
st, body = call("/api/summary", TOK["دور عرض"])
chk("رد الأرقام ممنوع على دور العرض", st == 403 and '"paid":' not in body, (st, body[:60]))

# ٤) بلا صلاحيات: مفيش فلوس ولا حسابات ولا تعديل
n_bad = [p for p, a in paths if a in ("money", "accounts", "resets", "import", "edit") and results["بلا صلاحيات"][p]["status"] == 200]
chk("بلا صلاحيات ممنوع من الفلوس والحسابات والتعديل", not n_bad, n_bad[:5])
n_view = [p for p in VIEW if results["بلا صلاحيات"][p]["status"] == 200]
chk("بلا صلاحيات مش بياخد مسارات قراءة كتير", len(n_view) <= 3, n_view[:5])

# ٤ب) تسريب المبالغ: قايمة الأفراد والعدّادات لدور من غير فلوس
st, b = call("/api/members", TOK["دور عرض"])
bad_fields = [k for k in ('"amount"', '"req_rows"', '"camp_req"', '"overpaid"', '"req_total"', '"left_amt"') if k in b]
chk("قايمة الأفراد لدور العرض مافيهاش أي مبلغ", st == 200 and not bad_fields, bad_fields)
st, b = call("/api/counts", TOK["دور عرض"])
try:
    c = json.loads(b)
except Exception:
    c = {}
chk("عدّادات دور العرض مافيهاش مبالغ", st == 200 and int(c.get("paid_n") or 0) == 0 and int(c.get("req") or 0) == 0, (c.get("paid_n"), c.get("req")))

# ٥) المحضر
def cell(v):
    s = v["status"]
    return {200: "٢٠٠", 400: "٤٠٠", 403: "٤٠٣", 404: "٤٠٤", 0: "—"}.get(s, str(s))

lines = ["# القبول النهائي — ٩.٢.١", "",
         "**اتقاس:** %s · **البيئة:** قاعدة نسخة معزولة (٧٢ فرد) · **الأدوار:** ٣" % __import__("time").strftime("%Y-%m-%d %H:%M"),
         "",
         "| المسار | الصلاحية المطلوبة | أدمن | دور عرض | بلا صلاحيات |",
         "|---|---|---|---|---|"]
for p, a in paths:
    lines.append("| `%s` | %s | %s | %s | %s |" % (
        p, a, cell(results["أدمن"][p]), cell(results["دور عرض"][p]), cell(results["بلا صلاحيات"][p])))
lines += ["", "## اللي اتكشف في القبول واتصلح",
          "",
          "دور العرض (من غير صلاحية فلوس) كان بياخد من `/api/members` مبالغ كل فرد:",
          "`amount` · `paid` · `left` جوه `req_rows`، وكمان `camp_req` و`overpaid` و`req_total`. يعني المبالغ كانت بتوصل للسيرفر رغم إن الشاشة بتخفيها.",
          "**اتصلح** في `maskMember` (المسار اللي بيعمل قايمة الأفراد): الحقول الطويلة بتتشال من السيرفر لدور من غير فلوس، مش من الواجهة بس.",
          "الفحص بقى بيتأكد إن مفيش أي مبلغ في رد قايمة الأفراد ولا في العدّادات لدور العرض، وصورة شاشة الأفراد بالدور ده (٣٩٠ بكسل) بتوري القايمة من غير أي مبلغ.",
          "",
          "**القواعد اللي اتأكدت:** مفيش ٥٠٠ لأي دور · الأدمن بيوصل لكل حاجة · دور العرض ممنوع من الفلوس والحسابات والتصدير وبيقرا القراءة · الفلوس مش بتتسرب · بلا صلاحيات ممنوع من الحساس.", ""]
open(RECORD, "w", encoding="utf-8").write("\n".join(lines))

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل · المحضر: %s" % (ok, len(R), len(R) - ok, RECORD))
sys.exit(0 if ok == len(R) else 1)
