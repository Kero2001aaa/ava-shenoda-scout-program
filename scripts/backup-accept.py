#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٧.٢.١: النسخة اليومية — بتتعمل لوحدها كل يوم، وبتتقري وتتنزّل صح.

الشرط: السيرفر شغال على ٣٩٩٩ على قاعدة scout_fixture، وجدول kv اتمسح منه
مفاتيح النسخ قبل التشغيل عشان نتأكد إن النسخة اللي بتتعمل دي من المؤقت مش قديمة.
  python3 scripts/backup-accept.py
"""
import json, os, re, subprocess, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:160] + "]" if detail != "" else ""), flush=True)


def raw(path, who="admin"):
    rq = urllib.request.Request(BASE + path)
    if who:
        rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e:
        try:
            return e.code, e.read(), dict(e.headers)
        except Exception:
            return e.code, b"", {}


def js(path, who="admin"):
    st, b, h = raw(path, who)
    try:
        return st, json.loads(b.decode() or "{}")
    except Exception:
        return st, {}


def post(path, body, who="admin"):
    data = json.dumps(body).encode()
    rq = urllib.request.Request(BASE + path, data=data, method="POST")
    rq.add_header("content-type", "application/json")
    rq.add_header("cookie", "scout_sid=" + TOK[who])
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


def src(p):
    return open(os.path.join(ROOT, p), encoding="utf-8").read()


TODAY = subprocess.run(["date", "-u", "+%F"], capture_output=True, text=True).stdout.strip()

# ---------- ١) التظبيط نفسه: الـ cron والموقت ----------
wr = src("wrangler.toml")
chk("wrangler فيه trigger للـ cron", "[triggers]" in wr and "crons" in wr, re.findall(r'crons\s*=\s*\[[^\]]*\]', wr))
chk("الـ cron يومي الساعة ٢ الفجر UTC", re.search(r'crons\s*=\s*\[\s*"0 2 \* \* \*"\s*\]', wr) is not None, "")
idx = src("src/index.js")
chk("فيه handler اسمه scheduled", re.search(r'async scheduled\(\s*event,\s*env,\s*ctx', idx) is not None, "")
chk("المنطق اليومي مصدّر كدالة", "async function dailyBackupIfDue" in idx and "dailyBackupIfDue," in idx, "")
chk("النسخة بتحفظ سببها ونوعها", '"reason"' in idx and "reason: String(o.reason" in idx, "")
srv = src("server.js")
chk("سيرفر Node بيعمل النسخة بمؤقت", "setInterval(dailyBackupTick, 3600000)" in srv and "dailyBackupTick();" in srv, "")
chk("المؤقت بيشتغل من نفس المنطق", "dailyBackupIfDue(envFor()" in srv, "")
chk("الزيارة بقت على نفس الدالة", "dailyBackupIfDue(env, { reason: \"visit\" })" in idx, "")

# ---------- ٢) المؤقت عمل نسخة لوحده من غير أي زيارة ----------
st, j = js("/api/backup")
bks = j.get("backups") or []
chk("قايمة النسخ بتترجع", st == 200 and isinstance(bks, list), st)
chk("في نسخة اتعملت لوحدها عند تشغيل السيرفر", any(b.get("reason") == "server" for b in bks), [(b.get("reason"), b.get("ts")) for b in bks])
chk("النسخة دي بتاريخ النهاردة", any(str(b.get("ts"))[:10] == TODAY for b in bks), TODAY)
first = bks[0] if bks else {}
chk("النسخة فيها الحجم", int(first.get("bytes") or 0) > 1000, first.get("bytes"))
chk("النسخة متعلّمة تلقائية", first.get("auto") is True, first.get("auto"))

# ---------- ٣) مايعملش نسختين في نفس اليوم ----------
n0 = len(bks)
post("/api/visit", {"device": "accept-test"})
st, j2 = js("/api/backup")
chk("زيارة تانية في نفس اليوم مايعملش نسخة زيادة", len(j2.get("backups") or []) == n0, (n0, len(j2.get("backups") or [])))

# ---------- ٤) النسخة اليدوية ----------
st, j3 = post("/api/backup", {})
chk("النسخة اليدوية بترجع 200", st == 200 and j3.get("ok") is True, st)
made = j3.get("made") or {}
chk("النسخة اليدوية متعلّمة يدوية", made.get("auto") is False and made.get("reason") == "manual", made.get("reason"))
chk("عدد النسخ زاد واحد", len(j3.get("backups") or []) == n0 + 1, (n0, len(j3.get("backups") or [])))
chk("النسخة اليدوية فيها مين عملها", bool(made.get("who")), made.get("who"))

# ---------- ٥) النسخة فيها البيانات الحقيقية من الجداول ----------
URI = open("/tmp/test_uri_fixture.txt").read().strip()


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


m_db = int(psql("SELECT count(*) FROM members") or -1)
p_db = int(psql("SELECT count(*) FROM rel_payment") or -1)
chk("النسخة اللي بتتعمل بتعرف عدد الأفراد من الجداول", int(made.get("people") or -1) == m_db, (m_db, made.get("people")))
chk("النسخة بتغطي كل الجداول", int(made.get("tables") or 0) >= 30, made.get("tables"))
chk("حجم النسخة بقى فيه البيانات الحقيقية", int(made.get("bytes") or 0) > 20000, made.get("bytes"))

# ---------- ٦) تنزيل النسخة (للأدمن الرئيسي) ----------
mid = made.get("id")
mreq = urllib.request.Request(BASE + "/api/login", data=json.dumps({"pass": "TestMaster123!"}).encode(), method="POST")
mreq.add_header("content-type", "application/json")
mst = ""
try:
    with urllib.request.urlopen(mreq, timeout=20) as r:
        for c in (r.headers.get_all("set-cookie") or []):
            if c.startswith("scout_auth="):
                mst = c.split(";")[0]
except urllib.error.HTTPError as e:
    mst = ""
chk("دخول الأدمن الرئيسي اشتغل", mst != "", mst[:24])
rq = urllib.request.Request(BASE + "/api/backup?id=%s" % mid)
rq.add_header("cookie", mst or "scout_sid=" + TOK["admin"])
try:
    with urllib.request.urlopen(rq, timeout=40) as r:
        st, body = r.status, r.read()
except urllib.error.HTTPError as e:
    st, body = e.code, e.read()
chk("تنزيل النسخة للأدمن الرئيسي 200", st == 200, st)
try:
    snap = json.loads(body.decode())
except Exception:
    snap = {}
chk("الملف المنزّل JSON سليم", isinstance(snap, dict) and len(snap) > 3, list(snap)[:6])
chk("النسخة فيها البيانات الأساسية", all(k in snap for k in ("ledger", "store", "camp", "subs")), [k for k in ("ledger", "store", "camp", "subs") if k not in snap])
rows_total = sum(len(v) for v in snap.values() if isinstance(v, list)) + sum(len(v) for v in (snap.get("__tables") or {}).values() if isinstance(v, list))
chk("النسخة مش فاضية (حجمها وسطورها)", len(body) > 20000 and rows_total > 100, (len(body), rows_total))
tbl = snap.get("__tables") or {}
chk("جوه النسخة جدول الأفراد بعددهم", len(tbl.get("members") or []) == m_db, (m_db, len(tbl.get("members") or [])))
chk("جوه النسخة الدفعات بعددها", len(tbl.get("rel_payment") or []) == p_db, (p_db, len(tbl.get("rel_payment") or [])))
chk("جوه النسخة علامة النسخة", (snap.get("__meta") or {}).get("app") == "scout", snap.get("__meta"))
chk("النسخة فيها المخزن والخزنة والحسابات", all(k in tbl for k in ("lk_item", "rel_cash", "users")), [k for k in ("lk_item", "rel_cash", "users") if k not in tbl])
st, jb, _ = raw("/api/backup?id=%s" % mid, "view")
chk("مشرف عادي ماينزّلش النسخة (403)", st == 403 and (json.loads(jb.decode() or "{}").get("code") == 403), st)
st, jb2, _ = raw("/api/backup?id=1", "none")
chk("حساب من غير صلاحية مايشوفش النسخ (403)", st == 403, st)

# ---------- ٦) الشاشة بتقول الحقيقة ----------
scr = src("public/screens2.js")
chk("الشاشة بتقول النسخة اليومية شغالة", "النسخة اليومية التلقائية" in scr and "كل يوم ٤ الفجر" in scr, "")
chk("الشاشة مابقاش فيها «مش متظبطة»", "مش متظبطة" not in scr, "")
chk("الشاشة بتبيّن حالة النهاردة", "حالة النهاردة" in scr and "اتعملت النهاردة" in scr, "")
chk("الشاشة بتبيّن تلقائية ولا يدوية", "تلقائية" in scr and "يدوية" in scr, "")
live = src("public/app-live.js")
chk("كارت السجل بيفرّق بين التلقائية واليدوية", "نسخة' + (b.auto ? ' تلقائية' : ' يدوية')" in live, "")

# ---------- ٧) الملفات اللي على السيرفر ----------
for p in ("scripts/backup-unit.mjs", "scripts/backup.sh"):
    chk("الملف موجود: " + p, os.path.exists(os.path.join(ROOT, p)), "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
