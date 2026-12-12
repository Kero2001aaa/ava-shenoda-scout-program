#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة الإدارة والتقارير: أرقام متسقة · تنبيهات · سجل تعديلات · تصدير · الصلاحيات.

قراءة بس — مفيش أي كتابة على القاعدة.
  python3 scripts/admin-accept.py
"""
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


def req(path, who="admin", raw=False):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            body = r.read()
            if raw:
                return r.status, body, dict(r.headers)
            return r.status, json.loads(body.decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}
    except Exception as e:
        return 0, {"error": str(e)}


st, j = req("/api/summary")
chk("GET /api/summary بيرجع 200", st == 200, st)
secs = j.get("sectors") or []
tot = j.get("totals") or {}
chk("الملخص فيه قطاعات وإجمالي", bool(secs) and bool(tot), (len(secs), bool(tot)))
chk("مجموع أفراد القطاعات = الإجمالي", sum(int(s.get("n") or 0) for s in secs) == int(tot.get("n") or -1),
    (sum(int(s.get("n") or 0) for s in secs), tot.get("n")))
chk("مجموع المحصّل في القطاعات = الإجمالي", sum(float(s.get("paid") or 0) for s in secs) == float(tot.get("paid") or -1),
    (sum(float(s.get("paid") or 0) for s in secs), tot.get("paid")))
chk("الباقي = المطلوب - المحصّل", round(float(tot.get("req") or 0) - float(tot.get("paid") or 0), 2) == round(float(tot.get("left_amt") or 0), 2),
    (tot.get("req"), tot.get("paid"), tot.get("left_amt")))

st, j = req("/api/alarms")
chk("GET /api/alarms بيرجع 200 وقايمة تنبيهات", st == 200 and isinstance(j.get("alarms"), list), st)
chk("كل تنبيه فيه عنوان وعدد", all(a.get("title") and a.get("count") is not None for a in (j.get("alarms") or [])), len(j.get("alarms") or []))

st, j = req("/api/audit?limit=60")
rows = j.get("rows") or []
chk("GET /api/audit بيرجع 200 وسجل", st == 200 and isinstance(rows, list), st)
chk("السجل فيه تعديلات مسجلة", len(rows) > 0, len(rows))
chk("كل صف فيه وقت ومين عمل إيه", all(r.get("ts") and r.get("who") and r.get("what") for r in rows[:10]), len(rows))

# الصلاحيات
st, j = req("/api/summary", "view")
chk("عرض فقط: الأرقام المالية ممنوعة (403)", st == 403, st)
st, j = req("/api/audit?limit=5", "view")
chk("عرض فقط: سجل التعديلات ممنوع (403)", st == 403, st)
st, j = req("/api/summary", "none")
chk("بدون صلاحيات: الأرقام ممنوعة (403)", st == 403, st)

# التصدير
st, body, hdrs = req("/api/export/members", "admin", raw=True)
ct = (hdrs.get("content-type") or "").lower()
chk("تصدير الأفراد: 200", st == 200, st)
chk("التصدير بيرجع ملف CSV", "csv" in ct or "text/plain" in ct, ct)
chk("ملف التصدير فيه سطور أفراد", st == 200 and body.count(b"\n") > 5, st == 200 and body.count(b"\n"))
st, j = req("/api/export/members", "view")
chk("عرض فقط: التصدير ممنوع (403)", st == 403, st)

# الشاشة
rq = urllib.request.Request(BASE + "/app/admin.html")
with urllib.request.urlopen(rq, timeout=20) as r:
    html = r.read().decode("utf-8", "replace")
chk("صفحة الإدارة بتتحمّل", r.status == 200 and "admin.js" in html, r.status)
chk("فيها كارت الأرقام وقوايم القطاعات والتنبيهات والسجل",
    all(x in html for x in ('id="sumcard"', 'id="sectors"', 'id="alarms"', 'id="audit"', 'id="exportbtn"')), True)
chk("فيها تاب الإدارة", 'href="admin.html"' in html, True)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
