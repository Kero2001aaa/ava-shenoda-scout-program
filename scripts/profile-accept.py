#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول: بروفايل الفرد من سجل الفرد + الربط التلقائي بالرقم القومي.
  python3 scripts/profile-accept.py
متكرر بأمان: بينضّف أي أثر من تشغيل سابق (حساب على نفس الفرد + أفراد اتولدوا من التسجيل)
ويولّد رقم قومي وتليفونات جديدة كل مرة.
"""
import json, re, sys, time, subprocess, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
DB = open("/tmp/test_uri_fixture.txt").read().strip()
R = []
MID = 9004                    # فرد موجود في نسخة التجربة وعليه مطلوب ومدفوع
MKEY = "زهرات|904"
NID_OK = "29901011234567"     # رقمه القومي
NID_NONE = None               # بيتولّد تحت
PH = {}


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:130] + "]" if d != "" else ""))


def call(path, tok=None, body=None):
    data = None if body is None else json.dumps(body).encode()
    rq = urllib.request.Request(BASE + path, data=data, method="POST" if body is not None else "GET")
    rq.add_header("content-type", "application/json")
    if tok: rq.add_header("cookie", "scout_sid=" + tok + "; scout_auth=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            return r.status, r.headers.get("set-cookie") or "", (r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("set-cookie") or "", (e.read().decode() or "{}")


def j(t):
    try:
        return json.loads(t or "{}")
    except Exception:
        return {}


def psql(sql):
    p = subprocess.run(["psql", DB, "-At", "-F|", "-c", sql], capture_output=True, text=True)
    return [l.split("|") for l in (p.stdout or "").strip().splitlines() if l.strip()]


def login(u, p):
    st, ck, b = call("/api/login", None, {"user": u, "pass": p})
    m = re.search(r"scout_sid=([^;]+)", ck or "")
    return st, (m.group(1) if m else ""), j(b)


SUF = str(int(time.time()) % 100000)
mas = open("/tmp/tok_master_fx.txt").read().strip()

# رقم قومي جديد بصيغة سليمة ومش موجود في القاعدة (٣ + تاريخ ميلاد + ٧ أرقام)
while True:
    NID_NONE = "301010101" + str(int(time.time() * 1000) % 100000).zfill(5)
    if not psql("select 1 from members where nid = '%s'" % NID_NONE):
        break
PH = {"ok": "0111%07d" % (int(time.time()) % 10000000), "none": "0112%07d" % (int(time.time()) % 10000000)}

# ---------- تنظيف أثر أي تشغيل سابق (عشان الفحص يبقى متكرر) ----------
subprocess.run(["psql", DB, "-At", "-c", "delete from meta where k = 'edit_requests'"], capture_output=True, text=True)
accs0 = j(call("/api/accounts", mas)[2]).get("accounts", [])
for a in accs0:
    if re.match(r"^(auto|nolink|nonid|probe)\d+$", str(a.get("user") or "")) or str(a.get("memberKey") or "") == MKEY:
        call("/api/accounts", mas, {"op": "del", "id": a.get("id")})
# أفراد اتولدوا من تسجيل سابق (مش أفراد البيانات الأصلية)
psql("delete from members where name in ('حالة بدون سجل','حالة بدون رقم') or (nid is not null and nid <> '' and nid not in ('%s') and id > 9004 and name like '%%تجريبي%%')" % NID_OK)

# ١) تسجيل برقم قومي موجود → ربط تلقائي
st, _, b = call("/api/signup", None, {"name": "فرد تجريبي رابع", "nid": NID_OK, "phone": PH["ok"], "birth": "1999-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "auto" + SUF})
sg = j(b)
chk("التسجيل بالرقم القومي بيربط تلقائي", st == 200 and sg.get("member_linked") is True, "%s %s" % (st, sg.get("member_why")))
u1, p1 = sg.get("user"), sg.get("pass")
chk("التسجيل رجّع حساب", bool(u1 and p1), u1)

# ٢) الحساب مستني موافقة → الأدمن يفعّله
accs = j(call("/api/accounts", mas)[2]).get("accounts", [])
aid = [a["id"] for a in accs if a.get("user") == u1]
if aid:
    call("/api/accounts", mas, {"op": "approve", "id": aid[0]})
    chk("الحساب اتربط بالفرد في سجله", any(a.get("user") == u1 and a.get("memberKey") == MKEY for a in j(call("/api/accounts", mas)[2]).get("accounts", [])), "")
st, tok1, _ = login(u1, p1)
chk("الفرد دخل بحسابه", st == 200 and bool(tok1), st)

# ٣) بروفايله: بياناته ومستحقاته هو بس
st, _, b = call("/api/myprofile", tok1)
pf = j(b)
chk("البروفايل راجع ومربوط", st == 200 and pf.get("linked") is True, st)
mem = pf.get("member") or {}
dues = pf.get("dues") or {}
chk("البروفايل بيقرا من سجل الفرد", mem.get("id") == MID and mem.get("sector") == "زهرات", "%s %s" % (mem.get("id"), mem.get("sector")))
chk("فيه مطلوب ومدفوع وباقي", all(k in dues for k in ("req", "paid", "left")), list(dues.keys()))

# ٤) نفس أرقام كارت الفرد عند الأدمن
cd = j(call("/api/card?id=%d&r=%s" % (MID, SUF), mas)[2])
mm = cd.get("member") or {}
chk("نفس المطلوب اللي في كارت الفرد", float(dues.get("req") or 0) == float(mm.get("req") or 0), "%s / %s" % (dues.get("req"), mm.get("req")))
chk("نفس المدفوع اللي في كارت الفرد", float(dues.get("paid") or 0) == float(mm.get("paid") or 0), "%s / %s" % (dues.get("paid"), mm.get("paid")))

# ٥) مفيش بيانات فرد تاني في الرد
txt = json.dumps(pf, ensure_ascii=False)
chk("الرد فيه فرد واحد بس", txt.count('"id"') == 1, txt.count('"id"'))
chk("الرد مفيهوش رقم قومي", NID_OK not in txt, "")

# ٦) رقم قومي مش موجود → سجل جديد وربط
st, _, b = call("/api/signup", None, {"name": "حالة بدون سجل", "nid": NID_NONE, "phone": PH["none"], "birth": "2001-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "nolink" + SUF})
sg2 = j(b)
chk("رقم قومي مش موجود → سجل فرد جديد وربط", st == 200 and sg2.get("member_linked") is True, "%s %s" % (st, sg2.get("member_why")))

# ٧) من غير رقم قومي صحيح → مرفوض
st, _, b = call("/api/signup", None, {"name": "حالة بدون رقم", "nid": "123", "phone": "0113%07d" % (int(time.time()) % 10000000), "birth": "2001-01-01", "sector": "زهرات", "stage": "خامسة ابتدائي", "user": "nonid" + SUF})
chk("رقم قومي غلط → التسجيل نفسه مرفوض", st == 400, st)

# ٨) شاشة «حسابي» في التطبيق: /account بيحوّل على الشاشة، والشاشة فيها المستحقات والزيادة وزرار كلمة السر
rq = urllib.request.Request(BASE + "/account", method="GET")
rq.add_header("cookie", "scout_sid=" + tok1 + "; scout_auth=" + tok1)
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None
op = urllib.request.build_opener(NoRedir)
try:
    with op.open(rq, timeout=20) as r:
        loc = r.headers.get("location") or ""
        st = r.status
except urllib.error.HTTPError as e:
    loc = e.headers.get("location") or ""
    st = e.code
chk("/account تحويل لـ /#account", st in (301, 302) and loc.endswith("/#account"), "%s %s" % (st, loc))
st, _, js = call("/screens2.js")
chk("شاشة حسابي جوه التطبيق (S.account) موجودة", st == 200 and "S.account" in js, st)
chk("شاشة حسابي فيها «مستحقاتي» و«زيادة عن المطلوب»", "مستحقاتي" in js and "زيادة عن المطلوب" in js, "")
chk("كلمة السر في شاشة لوحدها (changepass)", "S.changepass" in js and "changepass" in js, "")
_acc = js[js.find("S.account = function"):js.find("S.changepass = function")]
chk("شاشة كلمة السر مش جوه البروفايل", "pwOld" not in _acc and 'type="password"' not in _acc, len(_acc))
chk("صفحة حسابي مفيهاش رقم قومي", NID_OK not in js, "")

# ٩) طلب تعديل على نفسه (بعد منح الصلاحية) شغال، وعلى غيره مرفوض
if aid:
    call("/api/accounts", mas, {"op": "perms", "id": aid[0], "perms": {"view": "view", "edit": "view", "req_make": "view", "money": "none", "accounts": "none"}})
accsB = j(call("/api/accounts", mas)[2]).get("accounts", [])
mineB = [a for a in accsB if a.get("user") == u1]
chk("حساب الفرد واخد دور «أساسي»", bool(mineB) and mineB[0].get("roleId") == "r_basic", mineB[0].get("roleId") if mineB else None)
st, tok1b, _ = login(u1, p1)
st, _, _ = call("/api/members", tok1b)
chk("حساب الفرد ممنوع من قايمة الأفراد", st == 403, st)
st, _, _ = call("/api/money", tok1b)
chk("حساب الفرد ممنوع من شاشة الفلوس", st == 403, st)
st, _, b = call("/api/editreq", tok1b, {"member": MID, "changes": {"school": "مدرسة تجريبية"}, "reason": "اسم المدرسة غلط"})
chk("الفرد يطلب تعديل على سجله هو", st == 200, "%s %s" % (st, j(b).get("error")))
st, _, b = call("/api/editreq", tok1b, {"member": 9002, "changes": {"school": "مدرسة"}, "reason": "س"})
chk("الفرد ممنوع يطلب على فرد تاني", st == 403, st)

# ---------- تنظيف اللي عملناه (يسيب القاعدة زي ما كانت) ----------
for a in j(call("/api/accounts", mas)[2]).get("accounts", []):
    if re.match(r"^(auto|nolink|nonid)\d+$", str(a.get("user") or "")):
        call("/api/accounts", mas, {"op": "del", "id": a.get("id")})
psql("delete from members where name in ('حالة بدون سجل','حالة بدون رقم')")
subprocess.run(["psql", DB, "-At", "-c", "delete from meta where k = 'edit_requests'"], capture_output=True, text=True)

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
