#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٧.٢.٢: استرجاع نسخة مجرَّب — استرجاع فعلي على قاعدة معزولة وإثبات بالأرقام
إن الصفوف رجعت زي ما كانت قبل الاسترجاع.

مبيمسش أي بيانات حقيقية: بيشتغل على قاعدة وهمية بتتبني نسخة من scout_fixture.
  python3 scripts/restore-accept.py
"""
import json, os, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = open("/tmp/test_uri_drill.txt").read().strip()
BASE = "http://127.0.0.1:3998"
TOK = {}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:160] + "]" if detail != "" else ""), flush=True)


def psql(q, uri=None):
    r = subprocess.run(["psql", uri or SCRATCH, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def req(path, body=None, cookie=None):
    data = json.dumps(body).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if data is not None else "GET")
    if data is not None:
        rq.add_header("content-type", "application/json")
    if cookie:
        rq.add_header("cookie", cookie)
    try:
        with urllib.request.urlopen(rq, timeout=120) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def js(path, body=None, cookie=None):
    st, b = req(path, body, cookie)
    try:
        return st, json.loads(b.decode() or "{}")
    except Exception:
        return st, {}


# ---------- ٠) قاعدة معزولة مبنية من نسخة، مفيش أي بيانات حقيقية ----------
chk("القاعدة المعزولة مختلفة عن أي قاعدة حقيقية", "scout_restore_drill" in SCRATCH, SCRATCH.split("/")[-1].split("?")[0])
n_m = int(psql("SELECT count(*) FROM members") or -1)
n_p = int(psql("SELECT count(*) FROM rel_payment") or -1)
chk("القاعدة فيها بيانات قبل أي حاجة", n_m > 0 and n_p >= 0, (n_m, n_p))

# ---------- ١) دخول الأدمن الرئيسي ----------
# كوكي الجلسة جاي في الهيدر
rq = urllib.request.Request(BASE + "/api/login", data=json.dumps({"pass": "TestMaster123!"}).encode(), method="POST")
rq.add_header("content-type", "application/json")
try:
    with urllib.request.urlopen(rq, timeout=30) as r:
        for c in (r.headers.get_all("set-cookie") or []):
            if c.startswith("scout_auth="):
                master = c.split(";")[0]
except urllib.error.HTTPError as e:
    master = ""
chk("دخول الأدمن الرئيسي", master != "", master[:20])
ADMIN = master

# ---------- ٢) نسخة جديدة قبل أي تعديل ----------
st, j = js("/api/backup", {}, ADMIN)
chk("عمل نسخة قبل التجربة", st == 200 and j.get("ok") is True, st)
snap_id = (j.get("made") or {}).get("id")
snap_tbl = {}
st, jl = js("/api/backup", None, ADMIN)
chk("النسخة ظهرت في القايمة", any(str(b.get("id")) == str(snap_id) for b in (jl.get("backups") or [])), snap_id)

# نقرا محتوى النسخة نفسها من المخزن (نفس اللي الاسترجاع بيقراه)
dump = json.loads(psql("SELECT v FROM kv WHERE k = 'backup:%s'" % snap_id) or "{}")
snap_tbl = dump.get("__tables") or {}
chk("النسخة فيها جداول", len(snap_tbl) > 30, len(snap_tbl))
before = {t: len(v) for t, v in snap_tbl.items() if isinstance(v, list)}
chk("عدد الأفراد في النسخة = القاعدة", before.get("members") == n_m, (n_m, before.get("members")))
chk("عدد الدفعات في النسخة = القاعدة", before.get("rel_payment") == n_p, (n_p, before.get("rel_payment")))

# ---------- ٣) تعديل بعد النسخة: فرد جديد + دفعة + تغيير اسم ----------
mid_row = psql("SELECT id FROM members ORDER BY id LIMIT 1")
old_name = psql("SELECT name FROM members WHERE id = %s" % mid_row)
psql("INSERT INTO members (id, name, phone1, stage) VALUES (999001, 'فرد بعد النسخة', '01000000000', 'متقدم')")
psql("INSERT INTO rel_payment (id, member_id, amount, kind, receipt, ts, voided) VALUES (999001, 999001, 123, 'كاش', 'R-TEST-1', now(), 0)")
psql("UPDATE members SET name = 'اسم متغير' WHERE id = %s" % mid_row)
n_m2 = int(psql("SELECT count(*) FROM members"))
n_p2 = int(psql("SELECT count(*) FROM rel_payment"))
chk("التعديل بعد النسخة اتحفظ فعلاً", n_m2 == n_m + 1 and n_p2 == n_p + 1 and psql("SELECT name FROM members WHERE id = %s" % mid_row) == "اسم متغير", (n_m, n_m2, n_p, n_p2))

# ---------- ٤) حراسات الاسترجاع ----------
st, jb = js("/api/backup/restore", {"id": snap_id, "confirm": "استرجاع"}, None)
chk("من غير جلسة مايقدرش يسترجع", st in (401, 403), st)
st, jb2 = js("/api/backup/restore", {"id": snap_id}, master)
chk("من غير كلمة التأكيد بيترفض (400)", st == 400, st)
st, jb3 = js("/api/backup/restore", {"id": 1, "confirm": "استرجاع"}, master)
chk("نسخة مش موجودة بترجع 404", st == 404, st)

# ---------- ٥) الاسترجاع نفسه ----------
t0 = time.time()
st, jr = js("/api/backup/restore", {"id": snap_id, "confirm": "استرجاع"}, master)
secs = round(time.time() - t0, 1)
chk("الاسترجاع نجح", st == 200 and jr.get("ok") is True, (st, jr.get("restored")))
chk("الاسترجاع رجّع جداول", int((jr.get("restored") or {}).get("tables") or 0) > 30, (jr.get("restored") or {}))

# ---------- ٦) الإثبات بالأرقام ----------
after = {t: int(psql("SELECT count(*) FROM " + t) or -1) for t in before}
# جدول audit بيزيد سطر واحد لأنه بيسجل الاسترجاع نفسه
diff = {t: (before[t], after[t]) for t in before if before[t] != after[t] and t != "audit"}
chk("كل جدول رجع بنفس عدد صفوفه قبل الاسترجاع", not diff, diff)
chk("الفرد اللي اتضاف بعد النسخة اتشال", int(psql("SELECT count(*) FROM members WHERE id = 999001") or -1) == 0, psql("SELECT count(*) FROM members WHERE id = 999001"))
chk("الدفعة اللي اتضافت بعد النسخة اتشالت", int(psql("SELECT count(*) FROM rel_payment WHERE receipt = 'R-TEST-1'") or -1) == 0, "")
chk("الاسم اللي اتغير رجع زي النسخة", psql("SELECT name FROM members WHERE id = %s" % mid_row) == old_name, (mid_row, old_name, psql("SELECT name FROM members WHERE id = %s" % mid_row)))
chk("عدد الأفراد رجع زي النسخة", int(psql("SELECT count(*) FROM members") or -1) == n_m, n_m)
chk("الاسترجاع خلص في وقت معقول", secs < 120, str(secs) + " ث")

# ---------- ٧) الاسترجاع مسجّل في السجل ----------
log = psql("SELECT count(*) FROM audit WHERE what = 'استرجاع نسخة'")
chk("الاسترجاع اتسجل في سجل التعديلات", int(log or 0) >= 1, log)

# ---------- ٨) الشاشة ----------
scr = open(os.path.join(ROOT, "public", "screens2.js"), encoding="utf-8").read()
chk("في الشاشة زر استرجاع", "bkRestore" in scr, "")
chk("الشاشة بتطلب تأكيد بكلمة", "استرجاع" in scr, "")
chk("المسار موجود في خريطة الصلاحيات", '"/api/backup/restore": "accounts"' in open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read(), "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل · الاسترجاع خد %s ثانية" % (ok, len(R), len(R) - ok, secs))
sys.exit(0 if ok == len(R) else 1)
