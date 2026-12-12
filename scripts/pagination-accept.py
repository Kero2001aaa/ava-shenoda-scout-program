#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٥.١.٣: ترقيم صفحات للقراءات الكبيرة.
  python3 scripts/pagination-accept.py
"""
import json, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
R = []


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:120] + "]" if d != "" else ""))


def get(path, tok):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode() or "{}")
        except Exception: return e.code, {}


mas = open("/tmp/tok_master_fx.txt").read().strip()
st, full = get("/api/pays?limit=1000", mas)
chk("قايمة الدفعات بترجع", st == 200, st)
total = full.get("total", 0)
chk("الرد فيه total و limit و offset و has_more", all(k in full for k in ("total", "limit", "offset", "has_more")), list(full.keys())[:8])
chk("فيه دفعات فعلاً نجرّب عليها", total >= 2, total)
L = 1 if total < 3 else 2

st, p1 = get("/api/pays?limit=%d" % L, mas)
chk("limit بيحدد عدد الصفوف", st == 200 and len(p1.get("pays") or []) == L, len(p1.get("pays") or []))
chk("total بيفضل العدد الكلي مش عدد الصفحة", p1.get("total") == total, "%s/%s" % (p1.get("total"), total))
chk("has_more=true لما فيه باقي", p1.get("has_more") is True, p1.get("has_more"))
st, p2 = get("/api/pays?limit=%d&offset=%d" % (L, L), mas)
chk("offset بيغيّر الصفحة", st == 200 and (p2.get("pays") or []) != (p1.get("pays") or []), len(p2.get("pays") or []))
ids1 = [x.get("id") for x in (p1.get("pays") or [])]
ids2 = [x.get("id") for x in (p2.get("pays") or [])]
chk("مفيش صف متكرر بين الصفحتين", not (set(ids1) & set(ids2)), "%s | %s" % (ids1, ids2))
st, big = get("/api/pays?limit=99999", mas)
chk("السقف بيشتغل (limit أقصى ١٠٠٠)", st == 200 and big.get("limit") == 1000, big.get("limit"))
st, last = get("/api/pays?limit=%d&offset=%s" % (L, max(0, total - 1)), mas)
chk("آخر صفحة has_more=false", last.get("has_more") is False, last.get("has_more"))
st, zero = get("/api/pays?limit=0", mas)
chk("limit=0 مابيكسرش (بيرجع حد أدنى)", st == 200 and zero.get("limit") >= 1, zero.get("limit"))
st, neg = get("/api/pays?offset=-5", mas)
chk("offset سالب بيترجع لصفر", st == 200 and neg.get("offset") == 0, neg.get("offset"))

# الترقيم موجود كمان على قايمة الأفراد (اتعمل قبل كده) وبيقبل نفس الباراميترز
st, mm = get("/api/members?limit=5", mas)
chk("قايمة الأفراد بتحترم limit", st == 200 and len(mm.get("rows") or []) <= 5, len(mm.get("rows") or []))

src = open("src/index.js", encoding="utf-8").read()
chk("دالة ترقيم واحدة معرّفة", "var pageOf" in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
