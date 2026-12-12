#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول: بروفايل الفرد من سجل الفرد + الربط التلقائي بالرقم القومي.
  python3 scripts/profile-accept.py
"""
import json, re, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
R = []
NID_OK = "29901011234567"     # فرد موجود في نسخة التجربة (id 9004)
NID_NONE = "30101011234999"   # صيغة صحيحة ومش موجود


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:130] + "]" if d != "" else ""))


def call(path, tok=None, body=None):
    data = None if body is None else json.dumps(body).encode()
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if body is not None else "GET")
    rq.add_header("content-type", "application/json")
    if tok: rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, r.headers.get("set-cookie") or "", (r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, "", (e.read().decode() or "{}")


def j(t):
    try: return json.loads(t)
    except Exception: return {}


def login(u, p):
    st, ck, b = call("/api/login", None, {"user": u, "pass": p})
    m = re.search(r"scout_sid=([^;]+)", ck or "")
    return st, (m.group(1) if m else ""), j(b)


mas = open("/tmp/tok_master_fx.txt").read().strip()
import subprocess
subprocess.run(["psql", open("/tmp/test_uri_fixture.txt").read().strip(), "-At", "-c", "delete from meta where k = 'edit_requests'"], capture_output=True, text=True)
# تنظيف حسابات التجربة القديمة (نفس الرقم القومي) عشان الفحص يبقى متكرر
try:
    for a in j(call("/api/accounts", mas)[2]).get("accounts", []):
        if re.match(r"^(auto|nolink|nonid)\d+$", str(a.get("user") or "")):
            call("/api/accounts", mas, {"op": "del", "id": a.get("id")})
except Exception:
    pass
import time
SUF = str(int(time.time()) % 100000)

# ١) تسجيل برقم قومي موجود → ربط تلقائي
st, _, b = call("/api/signup", None, {"name": "فرد تجريبي رابع", "nid": NID_OK, "phone": "01000000011", "birth": "1999-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "auto" + SUF})
sg = j(b)
chk("التسجيل بالرقم القومي بيربط تلقائي", st == 200 and sg.get("member_linked") is True, "%s %s" % (st, sg.get("member_why")))
u1, p1 = sg.get("user"), sg.get("pass")
chk("التسجيل رجّع حساب", bool(u1 and p1), u1)

# ٢) الحساب مستني موافقة → الأدمن يفعّله
accs = j(call("/api/accounts", mas)[2]).get("accounts", [])
aid = [a["id"] for a in accs if a.get("user") == u1]
if aid:
    call("/api/accounts", mas, {"op": "approve", "id": aid[0]})
    chk("الحساب اتربط بالفرد في سجله", any(a.get("user") == u1 and a.get("memberKey") for a in j(call("/api/accounts", mas)[2]).get("accounts", [])), "")
st, tok1, _ = login(u1, p1)
chk("الفرد دخل بحسابه", st == 200 and bool(tok1), st)

# ٣) بروفايله: بياناته ومستحقاته هو بس
st, _, b = call("/api/myprofile", tok1)
pf = j(b)
chk("البروفايل راجع ومربوط", st == 200 and pf.get("linked") is True, st)
mem = pf.get("member") or {}
dues = pf.get("dues") or {}
chk("البروفايل بيقرا من سجل الفرد", mem.get("id") == 9004 and mem.get("sector") == "زهرات", "%s %s" % (mem.get("id"), mem.get("sector")))
chk("فيه مطلوب ومدفوع وباقي", all(k in dues for k in ("req", "paid", "left")), list(dues.keys()))

# ٤) نفس أرقام كارت الفرد عند الأدمن
cd = j(call("/api/card?id=9004", mas)[2])
mm = cd.get("member") or {}
chk("نفس المطلوب اللي في كارت الفرد", float(dues.get("req") or 0) == float(mm.get("req") or 0), "%s / %s" % (dues.get("req"), mm.get("req")))
chk("نفس المدفوع اللي في كارت الفرد", float(dues.get("paid") or 0) == float(mm.get("paid") or 0), "%s / %s" % (dues.get("paid"), mm.get("paid")))

# ٥) مفيش بيانات فرد تاني في الرد
txt = json.dumps(pf, ensure_ascii=False)
chk("الرد فيه فرد واحد بس", txt.count('"id"') == 1, txt.count('"id"'))
chk("الرد مفيهوش رقم قومي", NID_OK not in txt, "")

# ٦) رقم قومي مش موجود → مفيش ربط ورسالة واضحة
st, _, b = call("/api/signup", None, {"name": "حالة بدون سجل", "nid": NID_NONE, "phone": "01000000012", "birth": "2001-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "nolink" + SUF})
sg2 = j(b)
chk("رقم قومي مش موجود → سجل فرد جديد وربط", st == 200 and sg2.get("member_linked") is True, "%s %s" % (st, sg2.get("member_why")))

# ٧) من غير رقم قومي صحيح → مفيش ربط
st, _, b = call("/api/signup", None, {"name": "حالة بدون رقم", "nid": "123", "phone": "01000000013", "birth": "2001-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "nonid" + SUF})
chk("رقم قومي غلط → التسجيل نفسه مرفوض", st == 400, st)

# ٨) صفحة «حسابي» بتعرض بروفايله
st, _, html = call("/account", tok1)
chk("صفحة حسابي فيها بياناته", st == 200 and "فرد تجريبي رابع" in html, st)
chk("وفيها مستحقاته", "مستحقاتك" in html and "الباقي" in html, "")
chk("صفحة حسابي مفيهاش رقم قومي", NID_OK not in html, "")

# ٩) طلب تعديل على نفسه (بعد منح الصلاحية) شغال، وعلى غيره مرفوض
if aid:
    call("/api/accounts", mas, {"op": "perms", "id": aid[0], "perms": {"view": "view", "edit": "view", "req_make": "view", "money": "none", "accounts": "none"}})
# الدور «أساسي»: بروفايله بس
accsB = j(call("/api/accounts", mas)[2]).get("accounts", [])
mineB = [a for a in accsB if a.get("user") == u1]
chk("حساب الفرد واخد دور «أساسي»", bool(mineB) and mineB[0].get("roleId") == "r_basic", mineB[0].get("roleId") if mineB else None)
st, tok1b, _ = login(u1, p1)
st, _, _ = call("/api/members", tok1b)
chk("حساب الفرد ممنوع من قايمة الأفراد", st == 403, st)
st, _, _ = call("/api/money", tok1b)
chk("حساب الفرد ممنوع من شاشة الفلوس", st == 403, st)
st, _, b = call("/api/editreq", tok1b, {"member": 9004, "changes": {"school": "مدرسة تجريبية"}, "reason": "اسم المدرسة غلط"})
chk("الفرد يطلب تعديل على سجله هو", st == 200, "%s %s" % (st, j(b).get("error")))
st, _, b = call("/api/editreq", tok1b, {"member": 9002, "changes": {"school": "مدرسة"}, "reason": "س"})
chk("الفرد ممنوع يطلب على فرد تاني", st == 403, st)

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
