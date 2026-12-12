#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""٨.١.١ — بيسلاين أداء: بيقيس زمن استجابة أهم المسارات على قاعدة معزولة ويكتب المحضر.

قراءة بس — مفيش أي كتابة ولا تعديل بيانات.
  python3 scripts/perf-baseline.py            # بيستخدم سيرفر ٣٩٩٨ على القاعدة المعزولة
"""
import json, os, statistics, subprocess, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("PERF_BASE", "http://127.0.0.1:3998")
URI = open(os.environ.get("PERF_URI_FILE", "/tmp/test_uri_drill.txt")).read().strip()
RECORD = os.environ.get("PERF_OUT") or os.path.join(ROOT, "docs", "PERF-BASELINE.md")
LABEL = os.environ.get("PERF_LABEL", "")
RUNS = int(os.environ.get("PERF_RUNS", "10"))

PATHS = [
    ("/api/summary", "الأرقام العامة"),
    ("/api/members", "قايمة الأفراد"),
    ("/api/counts", "العدّادات"),
    ("/api/att", "الحضور"),
    ("/api/store", "المخزن"),
    ("/api/backup", "قايمة النسخ"),
    ("/api/export/monthly?month=2026-12&format=json", "معاينة التقرير الشهري"),
]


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
    raise SystemExit("مفيش جلسة")


def hit(path, cookie):
    rq = urllib.request.Request(BASE + path)
    rq.add_header("cookie", cookie)
    t0 = time.time()
    try:
        with urllib.request.urlopen(rq, timeout=60) as r:
            body = r.read()
            return (time.time() - t0) * 1000, r.status, len(body)
    except urllib.error.HTTPError as e:
        return (time.time() - t0) * 1000, e.code, 0


cookie = login()
members = psql("SELECT count(*) FROM members")
pays = psql("SELECT count(*) FROM rel_payment")
dbsize = psql("SELECT pg_size_pretty(pg_database_size(current_database()))")

rows = []
for path, label in PATHS:
    times = []
    status = 0
    size = 0
    for i in range(RUNS):
        ms, st, sz = hit(path, cookie)
        times.append(ms)
        status = st
        size = sz
    times.sort()
    p95 = times[min(len(times) - 1, int(round(0.95 * (len(times) - 1))))]
    rows.append({
        "path": path, "label": label, "status": status, "bytes": size,
        "min": round(times[0], 1), "median": round(statistics.median(times), 1),
        "p95": round(p95, 1), "max": round(times[-1], 1),
    })
    print("%-52s %s  وسط %6.1f ملّي · p95 %6.1f · أقصى %6.1f" % (path, status, rows[-1]["median"], p95, rows[-1]["max"]), flush=True)

stamp = time.strftime("%Y-%m-%d %H:%M")
lines = [
    "# بيسلاين الأداء — ٨.١.١" + (" — " + LABEL if LABEL else ""),
    "",
    "**اتقاس:** %s · **القاعدة:** نسخة معزولة من بيانات حقيقية الشكل (%s فرد · %s دفعة · حجم %s)" % (stamp, members, pays, dbsize),
    "**الطريقة:** كل مسار اتطلب %d مرات متتالية، والزمن بالملّي ثانية من أول الطلب لآخر بايت. قراءة بس." % RUNS,
    "",
    "| المسار | الحالة | الحجم | أقل | وسط | p95 | أقصى |",
    "|---|---|---|---|---|---|---|",
]
for r in rows:
    lines.append("| `%s` | %s | %s بايت | %.1f | %.1f | %.1f | %.1f |" % (
        r["path"], r["status"], r["bytes"], r["min"], r["median"], r["p95"], r["max"]))
slow = [r for r in rows if r["median"] > 400]
lines += [
    "",
    "**الخلاصة:** %s" % ("مفيش مسار وسطّه فوق ٤٠٠ ملّي ثانية." if not slow else "المسارات اللي وسطها فوق ٤٠٠ ملّي: " + ", ".join("`%s` (%.0f ملّي)" % (r["path"], r["median"]) for r in slow)),
    "",
    "**ملاحظة:** القياس على قاعدة محلية على نفس الجهاز — مش زمن الإنترنت. الرقم ده بيسلاين للمقارنة بعد تحسين الفهارس (٨.١.٢)، مش وعد بزمن المستخدم.",
    "",
]
open(RECORD, "w", encoding="utf-8").write("\n".join(lines))
print("\nالمحضر: %s" % RECORD)
print(json.dumps({"rows": rows, "members": members, "payments": pays, "dbsize": dbsize, "slow": len(slow)}, ensure_ascii=False))
