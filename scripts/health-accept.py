#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٨.٢.١: الفحص الدوري — حالة واحدة مفهومة (ok / degraded / down) بتغطي القاعدة والمخزن
وآخر نسخة احتياطية. على القاعدة المعزولة بس.
  python3 scripts/health-accept.py
"""
import json, os, re, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("PERF_BASE", "http://127.0.0.1:3998")
URI = open("/tmp/test_uri_drill.txt").read().strip()
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def health():
    try:
        with urllib.request.urlopen(BASE + "/api/health", timeout=30) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


# ---------- ١) الحالة الطبيعية ----------
st, h = health()
chk("الصحة بترجع 200", st == 200, st)
chk("الحالة ok", h.get("status") == "ok", h.get("status"))
chk("القاعدة متاحة", h.get("db") is True, h.get("db"))
chk("المخزن متاح", h.get("kv") is True, h.get("kv"))
chk("عمر آخر نسخة رقم بالساعات", isinstance(h.get("backup_age_hours"), int), h.get("backup_age_hours"))
age = h.get("backup_age_hours")
chk("آخر نسخة حديثة (أقل من ٣٦ ساعة)", h.get("backup_ok") is True and age is not None and int(age) <= 36, age)
dbm = int(psql("SELECT count(*) FROM members") or -1)
chk("عدد الأفراد في الفحص = القاعدة", int(h.get("members") or -1) == dbm, (dbm, h.get("members")))
chk("الفحص بيقول مصدر البيانات", h.get("src") in ("tables", "kv-doc"), h.get("src"))

# ---------- ٢) نسخة قديمة = حالة degraded ----------
old = psql("SELECT v FROM kv WHERE k = 'backups'")
bl = json.loads(old)
bl[-1]["ts"] = "2026-12-06T00:00:00.000Z"
psql("UPDATE kv SET v = '%s' WHERE k = 'backups'" % json.dumps(bl).replace("'", "''"))
psql("UPDATE kvver SET v = v + 1")
# السيرفر بيقرا المخزن من الذاكرة وبيراجع رقم النسخة كل ٥ ثواني — بنستنى لحد ما يشوف التغيير
st2, h2 = health()
for _ in range(15):
    if h2.get("status") == "degraded":
        break
    time.sleep(1)
    st2, h2 = health()
chk("نسخة بقالها أيام = degraded", st2 == 200 and h2.get("status") == "degraded", (st2, h2.get("status")))
chk("وبيقول إن النسخة مش حديثة", h2.get("backup_ok") is False, h2.get("backup_ok"))
chk("وبيحسب العمر صح", int(h2.get("backup_age_hours") or 0) >= 120, h2.get("backup_age_hours"))
psql("UPDATE kv SET v = '%s' WHERE k = 'backups'" % old.replace("'", "''"))
psql("UPDATE kvver SET v = v + 1")
st3, h3 = health()
for _ in range(15):
    if h3.get("status") == "ok":
        break
    time.sleep(1)
    st3, h3 = health()
chk("رجعت ok بعد ما رجّعت النسخة", h3.get("status") == "ok", h3.get("status"))

# ---------- ٣) الفحص الدوري شغال في السيرفر ----------
srv = open(os.path.join(ROOT, "server.js"), encoding="utf-8").read()
chk("فيه فحص دوري كل ساعة", "setInterval(healthTick, 3600000)" in srv, "")
chk("وبيسجل سطر مفهوم", "[health]" in srv and "backup_age_h" in srv, "")
blk = srv[srv.find("async function healthTick"):srv.find("dailyBackupTick();")]
chk("الفحص مايبعتش أي رسالة لحد", not re.search(r"toast|sms|whatsapp|sendMail|notify", blk), "")
idx = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
chk("الحالة والتغطية جوه المسار", '"status"' in idx and "backup_ok" in idx and "dbOk" in idx, "")
chk("لما القاعدة أو المخزن يقع بيرجع 503", 'status === "down" ? 503 : 200' in idx, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
