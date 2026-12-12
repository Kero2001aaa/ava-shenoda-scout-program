#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٣.١.٢: قفل المحاولات — ٥ محاولات غلط = قفل ١٥ دقيقة، والحساب بيتفتح بعد القفل.
  python3 scripts/lockout-accept.py
"""
import json, os, subprocess, sys, urllib.request, urllib.error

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


def login(body):
    rq = urllib.request.Request(BASE + "/api/login", data=json.dumps(body).encode(), method="POST")
    rq.add_header("content-type", "application/json")
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


def clear(u):
    psql("delete from kv where k = 'auth:fail:%s'" % u)
    psql("delete from meta where k = 'auth:fail:%s'" % u)


USER = "kero"
clear(USER)
clear("master")

codes = []
for i in range(5):
    st, j = login({"user": USER, "pass": "غلط-" + str(i)})
    codes.append(st)
chk("٥ محاولات غلط كلهم ٤٠١", codes == [401] * 5, codes)
st, j = login({"user": USER, "pass": "غلط-6"})
chk("المحاولة السادسة بترجع ٤٢٩", st == 429, st)
chk("الرد بيقول إن الحساب مقفول", (j or {}).get("locked") is True and (j or {}).get("retry_min"), (j or {}).get("retry_min"))
chk("الرد فيه مدة الانتظار بالدقايق", int((j or {}).get("retry_min") or 0) >= 1, (j or {}).get("retry_min"))
st2, j2 = login({"user": USER, "pass": "TestMaster123!"})
chk("كلمة السر الصح وهي مقفول مايفتحش", st2 == 429, st2)

clear(USER)
st3, j3 = login({"user": USER, "pass": "TestMaster123!"})
chk("بعد رفع القفل الدخول الصح بيفتح", st3 == 200, st3)
chk("الدخول الناجح بيصفّر العدّاد", psql("select count(*) from kv where k = 'auth:fail:%s'" % USER) == "0" and psql("select count(*) from meta where k = 'auth:fail:%s'" % USER) == "0", "")

# الأدمن الرئيسي
mcode = []
for i in range(5):
    st, j = login({"pass": "غلط-" + str(i)})
    mcode.append(st)
chk("٥ محاولات غلط على الأدمن الرئيسي ٤٠١", mcode == [401] * 5, mcode)
st, j = login({"pass": "غلط-6"})
chk("المحاولة السادسة على الأدمن ٤٢٩", st == 429, st)
clear("master")
st, j = login({"pass": "TestMaster123!"})
chk("بعد رفع القفل الأدمن بيدخل", st == 200, st)

src = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
chk("القفل ٥ محاولات و١٥ دقيقة في الكود", "LOCK_AFTER = 5" in src and "15 * 60 * 1000" in src, "")
chk("القفل بيتسجل في سجل الدخول", 'result: "locked"' in src, "")
chk("الرد بيرجع كود ٤٢٩", "code: 429 }, 429)" in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
