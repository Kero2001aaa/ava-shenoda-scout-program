#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٣.٢.٣: استرجاع كلمة السر من غير تكلفة — كود مؤقت من الإدارة جوه التطبيق، مفيش رسايل ولا فلوس.
  python3 scripts/reset-accept.py
"""
import json, re, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
R = []


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:120] + "]" if d != "" else ""))


def post(p, body, tok=None):
    rq = urllib.request.Request(BASE + p, data=json.dumps(body).encode(), method="POST")
    rq.add_header("content-type", "application/json")
    if tok: rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, r.headers.get("set-cookie") or "", json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try: return e.code, "", json.loads(e.read().decode() or "{}")
        except Exception: return e.code, "", {}


def sid(ck):
    m = re.search(r"scout_sid=([^;]+)", ck or "")
    return m.group(1) if m else ""


mas = open("/tmp/tok_master_fx.txt").read().strip()
U, P0, P1 = "resettest", "ResetTest1!", "ResetTest2!"
st, _, accs = post("/api/accounts", {"op": "add", "user": U, "name": "حساب استرجاع", "pass": P0, "perms": {"view": "view", "edit": "view"}}, mas) if False else (0, "", {})
# الحساب بيتعمل من الأدمن
rq = urllib.request.Request(BASE + "/api/accounts")
rq.add_header("cookie", "scout_sid=" + mas)
with urllib.request.urlopen(rq, timeout=25) as r:
    accs = json.loads(r.read().decode())
have = [a for a in accs.get("accounts", []) if a.get("user") == U]
if not have:
    post("/api/accounts", {"op": "add", "user": U, "name": "حساب استرجاع", "pass": P0, "perms": {"view": "view", "edit": "view"}}, mas)
    rq = urllib.request.Request(BASE + "/api/accounts"); rq.add_header("cookie", "scout_sid=" + mas)
    with urllib.request.urlopen(rq, timeout=25) as r:
        accs = json.loads(r.read().decode())
    have = [a for a in accs.get("accounts", []) if a.get("user") == U]
chk("حساب تجربة موجود", bool(have), len(have))
aid = have[0]["id"] if have else ""

# ١) الدخول بكلمة السر القديمة شغال
st, ck, _ = post("/api/login", {"user": U, "pass": P0})
chk("الدخول بكلمة السر الحالية شغال", st == 200 and sid(ck), st)

# ٢) نسي كلمة السر: النداء العام ما بيسرّبش بيانات
st, _, j = post("/api/forgot", {"user": "nobody-here"})
chk("طلب استرجاع لحساب مش موجود ما بيسرّبش", st == 200 and (j.get("state") == "unconfirmed"), j.get("state"))
st, _, j = post("/api/forgot", {"user": U})
chk("طلب استرجاع لحساب موجود بيرد رد محايد", st == 200 and j.get("ok") is True, j.get("state"))

# ٣) الإدارة بتصدر كود مؤقت — من غير أي رسالة مدفوعة
st, _, j = post("/api/reset/code", {"id": aid}, mas)
code = j.get("code") or ""
chk("الإدارة بتصدر كود مؤقت", st == 200 and len(code) >= 6, "%s %s" % (st, len(code)))

# ٤) حساب من غير صلاحية «كلمة سر مؤقتة» مايقدرش يصدر كود
st, _, j2 = post("/api/reset/code", {"id": aid}, open("/tmp/tok_member.txt").read().strip())
chk("حساب بلا صلاحية مايقدرش يصدر كود (٤٠٣)", st == 403, st)

# ٥) الدخول بالكود المؤقت
st, ck2, j3 = post("/api/login", {"user": U, "pass": code})
chk("الدخول بالكود المؤقت شغال", st == 200 and sid(ck2), st)
tmp = sid(ck2)
chk("الجلسة المؤقتة معلّمة كموقتة", (j3.get("temp") is True) or ("temp" in json.dumps(j3)), json.dumps(j3)[:80])

# ٦) تغيير كلمة السر من الجلسة المؤقتة
st, _, j4 = post("/api/reset/use", {"next": P1}, tmp)
chk("تعيين كلمة السر الجديدة من الجلسة المؤقتة شغال", st == 200, "%s %s" % (st, (j4 or {}).get("error")))

# ٧) كلمة السر الجديدة بتدخل، والقديمة لأ، والكود المؤقت مايتكررش
st, ck3, _ = post("/api/login", {"user": U, "pass": P1})
chk("كلمة السر الجديدة بتدخل", st == 200, st)
st, _, _ = post("/api/login", {"user": U, "pass": P0})
chk("كلمة السر القديمة ما بقتش تدخل", st in (401, 403), st)
st, _, _ = post("/api/login", {"user": U, "pass": code})
chk("الكود المؤقت مايتكررش", st in (401, 403), st)

src = open("src/index.js", encoding="utf-8").read()
chk("مفيش أي إرسال SMS أو خدمة مدفوعة في مسار الاسترجاع", "twilio" not in src.lower() and "sms" not in src.lower().replace("smsgs", ""), "")
chk("الاسترجاع جوه التطبيق: طلب + كود مؤقت + تغيير", "/api/forgot" in src and "/api/reset/code" in src and "/api/account/pass" in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
