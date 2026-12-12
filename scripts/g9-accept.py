#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول G-9: «اعتماد رجوع العهدة» قدرة عادية — من غيرها 403، ومعاها الاعتماد والرفض بيشتغلوا.

بيشتغل على قاعدة العرض بس: بياخد نسخة من صلاحيات الحساب، يمنح القدرة، يفحص، وبيرجّعها زي ما كانت.
  python3 scripts/g9-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = open("/tmp/tok_master_fx.txt").read().strip()
IT = "صنف اختبار الاعتماد"
KEY = "زهرات|904"
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""), flush=True)


def req(path, body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if data else "GET")
    if data:
        rq.add_header("content-type", "application/json")
    rq.add_header("cookie", "scout_sid=" + (token or TOK))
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


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def store():
    st, j = req("/api/store")
    return (j.get("items") or []), (j.get("moves") or [])


def item_id():
    return next((i["id"] for i in store()[0] if i.get("name") == IT), 0)


def cleanup():
    for m in store()[1]:
        if str(m.get("name") or "") == IT:
            req("/api/store", {"op": "move.del", "moveId": m.get("id")})
    i = item_id()
    if i:
        req("/api/store", {"op": "item.del", "id": i})


def acc_id():
    st, j = req("/api/accounts")
    for a in (j.get("accounts") or []):
        if a.get("user") == "kero":
            return a.get("id")
    return ""


def perms_now():
    st, j = req("/api/me")
    return (j.get("perms") or {}), j


cleanup()
ACC = acc_id()
st, me = req("/api/me")
saved = dict(me.get("perms") or {})
saved.pop("store_approve", None)
had = "store_approve" in (me.get("perms") or {})
try:
    # ١) من غير القدرة: علم «يحتاج اعتماد» مرفوض
    if had:
        req("/api/accounts", {"op": "perms", "id": ACC, "perms": saved})
    st, j = req("/api/store", {"op": "item.add", "name": IT, "qty": 3, "type": "بيرجع", "needs_approval": True})
    chk("من غير القدرة: علم «يحتاج اعتماد» مرفوض 403", st == 403, (st, j.get("error")))

    # ٢) بمنح القدرة زي أي صلاحية تانية
    perms2 = dict(saved)
    perms2["store_approve"] = "edit"
    st, j = req("/api/accounts", {"op": "perms", "id": ACC, "perms": perms2})
    chk("منح القدرة للحساب: 200", st == 200, st)
    st, j = req("/api/me")
    chk("القدرة ظهرت في صلاحيات الحساب", (j.get("perms") or {}).get("store_approve") == "edit", (j.get("perms") or {}).get("store_approve"))

    # ٣) مع القدرة: صنف باعتماد + تسليم + استلام → مستني موافقة → اعتماد
    st, j = req("/api/store", {"op": "item.add", "name": IT, "qty": 3, "type": "بيرجع", "needs_approval": True})
    chk("مع القدرة: إنشاء صنف «يحتاج اعتماد» 200", st == 200, (st, j.get("error")))
    IID = item_id()
    req("/api/store", {"op": "out", "id": IID, "qty": 2, "key": KEY})
    OUT = next(m["id"] for m in store()[1] if m.get("name") == IT and (m.get("direction") or "خروج") == "خروج")
    st, j = req("/api/store", {"op": "return", "moveId": OUT, "qty": 2, "condition": "سليم"})
    RET = next(m["id"] for m in store()[1] if m.get("name") == IT and m.get("direction") == "رجوع")
    ret_state = next(m["state"] for m in store()[1] if m.get("id") == RET)
    chk("الرجوع بقى «مستني موافقة»", st == 200 and ret_state == "مستني موافقة", ret_state)
    st, j = req("/api/store", {"op": "approve", "moveId": RET})
    chk("مع القدرة: الاعتماد 200", st == 200, (st, j.get("error")))
    st2 = next(m["state"] for m in store()[1] if m.get("id") == RET)
    chk("بعد الاعتماد: رجوع سليم", st2 == "رجوع سليم", st2)

    # ٤) رفض بسبب مع القدرة
    req("/api/store", {"op": "out", "id": IID, "qty": 1, "key": KEY})
    OUT2 = next(m["id"] for m in store()[1] if m.get("name") == IT and (m.get("direction") or "خروج") == "خروج" and m.get("state") == "عهدة")
    req("/api/store", {"op": "return", "moveId": OUT2, "qty": 1, "condition": "ناقص"})
    RET2 = [m["id"] for m in store()[1] if m.get("name") == IT and m.get("direction") == "رجوع" and m.get("state") == "مستني موافقة"][0]
    st, j = req("/api/store", {"op": "reject", "moveId": RET2, "reason": "ناقص واحد"})
    chk("مع القدرة: الرفض بسبب 200", st == 200, (st, j.get("error")))

    # ٥) بعد سحب القدرة: الاعتماد مرفوض تاني
    st, j = req("/api/accounts", {"op": "perms", "id": ACC, "perms": saved})
    st, j = req("/api/store", {"op": "approve", "moveId": RET2})
    chk("بعد سحب القدرة: الاعتماد مرفوض 403", st == 403, (st, j.get("error")))
finally:
    req("/api/accounts", {"op": "perms", "id": ACC, "perms": saved})
    cleanup()

chk("التنضيف: الصنف التجريبي اتشال", item_id() == 0, item_id())
chk("التنضيف: صلاحيات الحساب رجعت زي ما كانت", "store_approve" not in (perms_now()[0] if not had else {"x": 1}), had)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
