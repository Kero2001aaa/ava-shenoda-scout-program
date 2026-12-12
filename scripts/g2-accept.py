#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول G-2: شرائح القطاعات في شاشة الأفراد بتبان لكل الأدوار (مصدرها مسار مفتوح، مش مسار الفلوس)."""
import json, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def req(path, who="admin"):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}
    except Exception as e:
        return 0, {"error": str(e)}


def sectors_of(rows):
    out = []
    for r in rows or []:
        s = str(r.get("sector") or r.get("s") or "").strip()
        if s and s not in out:
            out.append(s)
    return out


st, j = req("/api/data", "view")
chk("دور العرض: /api/data بيرجع 200", st == 200, st)
secs = sectors_of(j.get("rows"))
chk("دور العرض: القطاعات موجودة في /api/data", len(secs) >= 3, len(secs))
chk("دور العرض: كل قطاع ليه اسم", all(len(s) > 1 for s in secs), secs[:3])

st, j = req("/api/summary", "view")
chk("دور العرض: /api/summary لسه ممنوع (403) — يعني مصدر الشرائح اتغيّر", st == 403, st)

st, j = req("/api/members?limit=2&sector=" + urllib.request.quote(secs[0]) if secs else "/api/members?limit=2", "view")
chk("دور العرض: فلترة الأفراد بالقطاع شغالة", st == 200 and len(j.get("rows") or []) > 0, st)

st, j = req("/api/data", "none")
chk("بدون صلاحيات: /api/data ممنوع (403) — مفيش شرائح ولا أفراد", st == 403, st)

st, j = req("/api/data", "admin")
chk("الأدمن: /api/data بيرجع نفس القطاعات", st == 200 and len(sectors_of(j.get("rows"))) >= 3, len(sectors_of(j.get("rows"))))

rq = urllib.request.Request(BASE + "/app/index.html")
with urllib.request.urlopen(rq, timeout=20) as r:
    html = r.read().decode("utf-8", "replace")
chk("شاشة الأفراد بتتحمّل وفيها حاوية الشرائح", r.status == 200 and 'id="chips"' in html and "members.js" in html, r.status)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
