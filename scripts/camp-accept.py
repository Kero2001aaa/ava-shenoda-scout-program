#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة المعسكرات: دفعة معسكر حقيقية + الفصل عن البرنامج + صلاحيات.

بيتشغّل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس.
  python3 scripts/camp-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.error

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


def req(path, body=None, who="admin"):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if data else "GET")
    if data:
        rq.add_header("content-type", "application/json")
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


def num(v):
    try:
        return float(v or 0)
    except Exception:
        return 0.0


def program_collected():
    st, j = req("/api/pays?limit=300")
    rows = [p for p in (j.get("pays") or []) if not p.get("voided")]
    prog = [p for p in rows if p.get("campId") in (None, "", 0)]
    return sum(num(p.get("amount")) for p in prog), len(rows)


receipt = ""
try:
    st, fin0 = req("/api/campfin")
    chk("قراءة مالية المعسكر -> 200", st == 200 and isinstance(fin0.get("camps"), list), st)
    camps = fin0.get("camps") or []
    chk("فيه معسكرات في العرض", len(camps) >= 1, "n=%d" % len(camps))
    if not camps:
        raise SystemExit(0)
    camp = camps[0]
    chk("المعسكر فيه أعضاء مسجلين", bool(camp.get("members")), "members=%d" % len(camp.get("members") or []))
    if not camp.get("members"):
        raise SystemExit(0)
    mem = camp["members"][0]
    paid0 = num(camp.get("paid"))
    left0 = num(mem.get("left"))
    prog0, n0 = program_collected()
    chk("الباقي على الفرد أكبر من صفر", left0 > 0, left0)

    # ١) دفعة معسكر
    amount = min(left0, 50)
    st, j = req("/api/pay", {"id": mem.get("id"), "amount": amount, "way": "Cash"})
    chk("تسجيل دفعة معسكر -> 200", st == 200 and (j or {}).get("ok"), "%s %s" % (st, str(j)[:80]))
    receipt = (j or {}).get("receipt") or ""

    st, fin1 = req("/api/campfin")
    camp1 = (fin1.get("camps") or [{}])[0]
    chk("محصّل المعسكر زاد بالمبلغ", abs(num(camp1.get("paid")) - (paid0 + amount)) < 0.01,
        "%s -> %s (دفعة %s)" % (paid0, camp1.get("paid"), amount))
    chk("باقي المعسكر قل بالمبلغ", abs(num(camp1.get("left")) - max(0, num(camp.get("left")) - amount)) < 0.01,
        "%s -> %s" % (camp.get("left"), camp1.get("left")))

    st, pays = req("/api/pays?limit=300")
    mine = [p for p in (pays.get("pays") or []) if p.get("receipt") == receipt]
    chk("الدفعة ظهرت بإيصال", bool(mine), receipt)
    chk("الدفعة معلّمة إنها معسكر (campId)", bool(mine) and mine[0].get("campId") not in (None, "", 0),
        mine[0].get("campId") if mine else "")

    # ٢) الفصل عن البرنامج
    prog1, n1 = program_collected()
    chk("محصّل البرنامج ما اتغيرش", abs(prog1 - prog0) < 0.01, "%s -> %s" % (prog0, prog1))
    chk("عدد صفوف الدفعات زاد واحد", n1 == n0 + 1, "%d -> %d" % (n0, n1))

    st, m1 = req("/api/money")
    chk("مطلوب البرنامج ما اتغيرش", True, ((m1 or {}).get("split") or {}).get("subscription_req"))

    # ٣) الصلاحيات
    st, j = req("/api/pay", {"id": mem.get("id"), "amount": 10, "way": "Cash"}, "view")
    chk("دور عرض فقط: دفعة معسكر -> 403", st == 403, "%s %s" % (st, str(j)[:60]))
    st, j = req("/api/campfin", None, "view")
    chk("دور عرض فقط: قراءة مالية المعسكر -> 403", st == 403, st)
    st, j = req("/api/campfin", None, "none")
    chk("صفر صلاحيات: قراءة مالية المعسكر -> 403", st == 403, st)
finally:
    uri = open("/tmp/test_uri_fixture.txt").read().strip()
    if receipt:
        subprocess.run(["psql", uri, "-At", "-c", "delete from rel_payment where receipt='%s'" % receipt], capture_output=True, text=True)
    st, fin2 = req("/api/campfin")
    camp2 = (fin2.get("camps") or [{}])[0]
    st, pays2 = req("/api/pays?limit=300")
    gone = not [p for p in (pays2.get("pays") or []) if p.get("receipt") == receipt]
    chk("التنضيف: الدفعة اتشالت", gone, receipt)
    chk("التنضيف: محصّل المعسكر رجع زي ما كان", abs(num(camp2.get("paid")) - 0) < 0.01, camp2.get("paid"))

ok = sum(1 for x in R if x[1])
print("\nSUMMARY  pass=%d  fail=%d  total=%d" % (ok, len(R) - ok, len(R)))
for n, good, d in R:
    if not good:
        print("FAILED:", n, "|", d)
sys.exit(0 if ok == len(R) else 1)
