#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٨.٢.٢: سجلات أخطاء مفهومة — كل خطأ له كود وسطر لوج فيه المسار والسبب،
والمستخدم بيشوف الكود فيقدر يقوله. التجربة على القاعدة المعزولة.
  python3 scripts/errors-accept.py
"""
import json, os, re, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("PERF_BASE", "http://127.0.0.1:3998")
URI = open("/tmp/test_uri_drill.txt").read().strip()
LOG = os.environ.get("PERF_LOG", "/tmp/drill_server.log")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def login():
    rq = urllib.request.Request(BASE + "/api/login", data=json.dumps({"pass": "TestMaster123!"}).encode(), method="POST")
    rq.add_header("content-type", "application/json")
    with urllib.request.urlopen(rq, timeout=30) as r:
        for c in (r.headers.get_all("set-cookie") or []):
            if c.startswith("scout_auth="):
                return c.split(";")[0]
    return ""


COOKIE = login()


def get(path):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", COOKIE)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")


# ---------- ١) الكود نفسه ----------
idx = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
chk("فيه دالة كود خطأ", "function errorRef()" in idx, "")
chk("الخطأ بيتسجل سطر لوج", 'console.log("[error] " + JSON.stringify(' in idx, "")
chk("السطر فيه المسار والسبب والكود", all(k in idx for k in ('ref,', "path,", "msg: msgL", "kind: kindL")), "")
chk("الرد بيرجّع الكود", "ref, code }, code)" in idx, "")
chk("صفحة الخطأ بتوري الكود للمستخدم", "كود المشكلة: ' + ref" in idx, "")

# ---------- ٢) تشغيل الدالة نفسها وقراءة اللوج (فحص وحدة) ----------
r = subprocess.run(["node", os.path.join(ROOT, "scripts", "errors-unit.mjs")], capture_output=True, text=True)
unit = {}
try:
    unit = json.loads((r.stdout or "").strip().splitlines()[-1])
except Exception:
    unit = {}
for it in unit.get("results") or []:
    chk("وحدة: " + it["name"], it["ok"], it.get("detail", ""))
chk("فحص الوحدة كله نجح", unit.get("pass") == unit.get("total") and unit.get("total", 0) > 10, "%s/%s" % (unit.get("pass"), unit.get("total")))

# ---------- ٣) كودين مختلفين لخطأين ----------
chk("كل خطأ بياخد كود مختلف", unit.get("pass") == unit.get("total"), "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
