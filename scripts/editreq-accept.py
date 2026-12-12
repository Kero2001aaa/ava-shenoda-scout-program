#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول G-3: طلبات التعديل — قايد قطاع بيطلب تعديل، الأدمن يوافق فيتطبق لوحده، والقايد يشوف الرد.
  python3 scripts/editreq-accept.py
"""
import json, os, re, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
R = []


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:140] + "]" if d != "" else ""))


def req(path, tok=None, body=None, method=None):
    data = None if body is None else json.dumps(body).encode()
    m = method or ("POST" if body is not None else "GET")
    rq = urllib.request.Request(BASE + path, data=data, method=m)
    rq.add_header("content-type", "application/json")
    if tok: rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode() or "{}")
        except Exception: return e.code, {}


mas = open("/tmp/tok_master_fx.txt").read().strip()
# حساب دور محدود للتجربة: بيتعمل مرة واحدة بكلمة سر معروفة وبيدخل عادي
import time as _t
SUF = str(int(_t.time()) % 100000)
LIM_USER, LIM_PASS = "reqtester" + SUF, "ReqTest123!"


def login_user(u, pw):
    rq = urllib.request.Request(BASE + "/api/login", data=json.dumps({"user": u, "pass": pw}).encode(), method="POST")
    rq.add_header("content-type", "application/json")
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            ck = r.headers.get("set-cookie") or ""
            m = re.search(r"scout_sid=([^;]+)", ck)
            return (m.group(1) if m else "")
    except urllib.error.HTTPError:
        return ""


# تنظيف: الطلبات من تشغيل قديم تتشال عشان الفحص يبقى متكرر
import subprocess
URI = open("/tmp/test_uri_fixture.txt").read().strip()
subprocess.run(["psql", URI, "-At", "-c", "delete from meta where k = 'edit_requests'"], capture_output=True, text=True)

st_a, accs = req("/api/accounts", mas)
if not any((a.get("user") == LIM_USER) for a in (accs.get("accounts") or [])):
    req("/api/accounts", mas, {"op": "add", "user": LIM_USER, "name": "قايد قطاع تجريبي", "pass": LIM_PASS, "perms": {"view": "view", "edit": "view", "money": "none", "export": "none", "nid": "none", "health": "none", "accounts": "none", "notes": "none", "audit": "none", "resets": "none", "store_approve": "none", "req_approve": "none", "req_make": "view"}})
lim = login_user(LIM_USER, LIM_PASS)
chk("حساب الدور المحدود دخل بجلسة سليمة", bool(lim), "")

st, mem = req("/api/members?x=1", mas)
rows = mem.get("members") or mem.get("rows") or []
chk("قايمة الأفراد راجعة للأدمن", st == 200 and len(rows) > 0, "%s %s" % (st, len(rows)))
mid = rows[0].get("id") if rows else 0
old_phone = rows[0].get("phone1") if rows else ""
chk("لقينا فرد نجرّب عليه", bool(mid), mid)

# ١) قايد قطاع (دور محدود) بيعمل طلب
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"phone1": "01000000001", "school": "مدرسة تجريبية"}, "reason": "الرقم القديم مش شغال"})
chk("الدور المحدود يقدر يبعت طلب", st == 200 and (j.get("request") or {}).get("status") == "pending", st)
rid = (j.get("request") or {}).get("id", "")
chk("الطلب متسجل بمعرّف وحالة معلّقة", bool(rid), rid)
chk("الطلب مسجّل اسم صاحبه", bool((j.get("request") or {}).get("by")), (j.get("request") or {}).get("by"))
chk("الطلب محفوظ القيمة القديمة", any((c.get("oldValue") == str(old_phone or "")) for c in ((j.get("request") or {}).get("changes") or [])), (j.get("request") or {}).get("changes"))
chk("الطلب شايل أكتر من حقل", len((j.get("request") or {}).get("changes") or []) == 2, len((j.get("request") or {}).get("changes") or []))

# ٢) نفس الطلب تاني = مرفوض (معلّق موجود)
st, j = req("/api/editreq", lim, {"member": mid, "field": "phone1", "value": "01000000002", "reason": "تاني"})
chk("طلب مكرر على نفس الحقل بيترفض ٤٠٩", st == 409, st)

# ٣) حقل مش مسموح
st, j = req("/api/editreq", lim, {"member": mid, "field": "req", "value": "0", "reason": "س"})
chk("حقل مش من المسموح بيترفض ٤٠٠", st == 400, st)

# ٤) من غير سبب
st, j = req("/api/editreq", lim, {"member": mid, "field": "school", "value": "مدرسة تجريبية", "reason": ""})
chk("طلب من غير سبب بيترفض ٤٠٠", st == 400, st)

# ٥) الدور المحدود مايشوفش القايمة ولا يعتمد
st, j = req("/api/editreqs", lim)
chk("الدور المحدود ممنوع من قايمة الطلبات ٤٠٣", st == 403, st)
st, j = req("/api/editreq/decide", lim, {"id": rid, "action": "approve"})
chk("الدور المحدود ممنوع من الاعتماد ٤٠٣", st == 403, st)
st, j = req("/api/editreq/decide", None, {"id": rid, "action": "approve"})
chk("من غير تسجيل دخول ممنوع ٤٠١/٤٠٣", st in (401, 403), st)

# ٦) الأدمن بيشوف الطلب
st, j = req("/api/editreqs", mas)
pend = j.get("pending") or []
chk("الأدمن بيشوف الطلبات المعلّقة", st == 200 and any(x.get("id") == rid for x in pend), "%s %s" % (st, len(pend)))

# ٧) الأدمن بيعتمد → بيتطبق لوحده
st, j = req("/api/editreq/decide", mas, {"id": rid, "action": "approve", "note": "اتأكدت من الرقم"})
chk("الاعتماد نجح", st == 200 and (j.get("request") or {}).get("status") == "approved", st)
chk("الاعتماد مسجّل إنه اتطبق", (j.get("request") or {}).get("applied") is True, "")
st, card = req("/api/card?id=%s&x=2" % mid, mas)
mm = card.get("member") or card.get("card") or {}
chk("التعديل اتطبق على كارت الفرد", st == 200 and str(mm.get("phone1") or "") == "01000000001", "%s %s" % (st, mm.get("phone1")))

# ٨) صاحب الطلب بيشوف الرد في الكارت
st, j = req("/api/editreq/mine?member=%s" % mid, lim)
items = j.get("items") or []
chk("القايد بيشوف رد الطلب في الكارت", st == 200 and any(x.get("id") == rid and x.get("status") == "approved" for x in items), "%s %s" % (st, len(items)))

# ٩) اعتماد تاني على نفس الطلب = مرفوض
st, j = req("/api/editreq/decide", mas, {"id": rid, "action": "approve"})
chk("اعتماد طلب متحسم تاني بيترفض ٤٠٩", st == 409, st)

# ١٠) رفض طلب
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"school": "مدرسة تانية"}, "reason": "اسم المدرسة غلط"})
rid2 = (j.get("request") or {}).get("id", "")
st, j = req("/api/editreq/decide", mas, {"id": rid2, "action": "reject", "note": "مش متأكد"})
chk("الرفض نجح والحالة rejected", st == 200 and (j.get("request") or {}).get("status") == "rejected", st)
st, j = req("/api/editreq/mine?member=%s&x=3" % mid, lim)
chk("القايد بيشوف إن طلبه اترفض", any(x.get("id") == rid2 and x.get("status") == "rejected" for x in (j.get("items") or [])), "")

# ١١) اللي عنده صلاحية تعديل مباشر مبيحتاجش طلب
st, j = req("/api/editreq", mas, {"member": mid, "field": "name", "value": "اسم", "reason": "س"})
chk("صاحب صلاحية التعديل بيتبلّه عدّل على طول (٤٠٠)", st == 400, st)

# ١٢) قيم غلط بترفض
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"phone1": "123"}, "reason": "س"})
chk("رقم تليفون غلط بيترفض ٤٠٠", st == 400, st)
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"phone1": "21012345678"}, "reason": "س"})
chk("تليفون مايبدأش بـ0 بيترفض ٤٠٠", st == 400, st)
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"nid": "12345"}, "reason": "س"})
chk("رقم قومي أقل من ١٤ رقم بيترفض ٤٠٠", st == 400, st)
st, j = req("/api/editreq", lim, {"member": mid, "changes": {"nid": "29901011234567", "birth": "2012-05-14"}, "reason": "س"})
chk("رقم قومي مش مطابق للميلاد بيترفض ٤٠٠", st == 400 and "مطابق" in (j.get("error") or ""), "%s %s" % (st, j.get("error")))
st, j = req("/api/editreq", lim, {"member": mid, "changes": {}, "reason": "س"})
chk("طلب من غير حقول بيترفض ٤٠٠", st == 400, st)

# صلاحية «طلب تعديل»: حساب من غيرها مايقدرش يبعت
req("/api/accounts", mas, {"op": "add", "user": "noreq" + SUF, "name": "بلا صلاحية طلب", "pass": "NoReq123!", "perms": {"view": "view", "edit": "view", "req_make": "none", "req_approve": "none", "accounts": "none"}})
noreq = login_user("noreq" + SUF, "NoReq123!")
if noreq:
    st, j = req("/api/editreq", noreq, {"member": mid, "changes": {"school": "مدرسة"}, "reason": "س"})
    chk("حساب من غير صلاحية «طلب تعديل» بيترفض ٤٠٣", st == 403, st)
else:
    chk("حساب من غير صلاحية «طلب تعديل» بيترفض ٤٠٣", False, "الحساب مادخلش")

# ١٣) السجل
src = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
chk("الاعتماد بيسجل في سجل التعديلات", 'kind: "editreq"' in src, "")
chk("صلاحية الاعتماد معرّفة كصلاحية عادية", '"req_approve"' in src and 'req_approve: "edit"' in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
