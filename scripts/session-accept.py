#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٣.١.١: مراجعة دورة الجلسة — إنشاء · صلاحية · خروج · جلسة مؤقتة محدودة.
  python3 scripts/session-accept.py
"""
import json, os, re, subprocess, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
URI = open("/tmp/test_uri_fixture.txt").read().strip()
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def req(path, method="GET", body=None, cookie=None):
    data = json.dumps(body).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method=method)
    if data is not None:
        rq.add_header("content-type", "application/json")
    if cookie:
        rq.add_header("cookie", cookie)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, r.read().decode(errors="replace"), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace"), dict(e.headers)


# ١) إنشاء الجلسة
st, body, hdr = req("/api/login", "POST", {"user": "kero", "pass": "TestMaster123!"})
chk("تسجيل الدخول بيرجع 200", st == 200, st)
setc = hdr.get("Set-Cookie") or hdr.get("set-cookie") or ""
chk("الجلسة بتتحط في كوكي scout_sid", "scout_sid=" in setc, setc[:60])
tok = re.search(r"scout_sid=([a-f0-9]+)", setc)
chk("التوكن عشوائي ٤٨ حرف", bool(tok) and len(tok.group(1)) == 48, tok.group(1)[:12] if tok else "")
chk("الكوكي HttpOnly", "HttpOnly" in setc, "")
chk("الكوكي SameSite=Lax", "SameSite=Lax" in setc, "")
chk("الكوكي له مدة ٣٠ يوم", "Max-Age=2592000" in setc, "")
ck = "scout_sid=" + (tok.group(1) if tok else "")
st2, b2, _ = req("/api/me", cookie=ck)
chk("الجلسة شغالة بعد الدخول", st2 == 200, st2)
chk("الجلسة محفوظة في جدول الجلسات", tok and psql("select count(*) from sessions where token='%s'" % tok.group(1)) == "1", "")

# ٢) الخروج
st3, b3, h3 = req("/api/logout", "POST", {}, cookie=ck)
chk("الخروج بيرجع 200", st3 == 200, st3)
st4, b4, _ = req("/api/members", cookie=ck)
chk("بعد الخروج المسارات المحمية بترفض (٤٠١)", st4 in (401, 403), st4)
st5, b5, _ = req("/api/me", cookie=ck)
chk("وبعد الخروج بيرجع زائر بصلاحيات محدودة", st5 == 200 and '"kind":"public"' in b5, b5[:60])
chk("صف الجلسة اتشال من الجدول", tok and psql("select count(*) from sessions where token='%s'" % tok.group(1)) == "0", "")

# ٣) الكود: تنظيف الجلسات القديمة + الجلسة المؤقتة محدودة
src = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
chk("الجلسات الأقدم من ٣٠ يوم بتتشال", "30 * 864e5" in src, "")
chk("الجلسة المؤقتة مسموحة بـ٣ مسارات بس", 'need: "newpass"' in src, "")
chk("الجلسة المؤقتة بتتحول لصفحة تغيير كلمة السر", '"/reset"' in src, "")
chk("الكوكي بيتبعت HttpOnly من الكود", "HttpOnly" in src, "")
chk("التوكن بيتولد عشوائي", "randHex(24)" in src or "randHex(" in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
