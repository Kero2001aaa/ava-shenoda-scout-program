#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٥.١.١ + ٥.١.٢: تحقق مدخلات موحّد وشكل أخطاء واحد.
  python3 scripts/validation-accept.py
"""
import json, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
R = []


def chk(n, c, d=""):
    R.append((n, bool(c), d)); print(("PASS  " if c else "FAIL  ") + n + ("   [" + str(d)[:130] + "]" if d != "" else ""))


def call(path, tok=None, body=None, method=None):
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
lim = open("/tmp/tok_member.txt").read().strip() if __import__("os").path.exists("/tmp/tok_member.txt") else ""

# ===== ٥.١.٢: شكل واحد لكل خطأ =====
cases = [
    ("من غير تسجيل دخول", "/api/members", None, None),
    ("حساب مش موجود", "/api/login", None, {"user": "ghost", "pass": "x"}),
    ("مسار مش موجود", "/api/does-not-exist", mas, None),
    ("ميثود غلط", "/api/login", mas, {"x": 1}),
    ("فرد مش موجود", "/api/card?id=999999", mas, None),
    ("طلب تعديل من غير حقول", "/api/editreq", lim, {"member": 9004, "changes": {}, "reason": "س"}),
    ("طلب تعديل بحقل غلط", "/api/editreq", lim, {"member": 9004, "changes": {"req": "1"}, "reason": "س"}),
    ("طلب تعديل بقيمة غلط", "/api/editreq", lim, {"member": 9004, "changes": {"phone1": "12"}, "reason": "س"}),
    ("اعتماد طلب مش موجود", "/api/editreq/decide", mas, {"id": "nope", "action": "approve"}),
    ("تعديل فرد بحقل مش مسموح", "/api/member/edit", mas, {"id": 9004, "patch": {"zzz": "1"}}),
    ("تعديل فرد بقيمة غلط", "/api/member/edit", mas, {"id": 9004, "patch": {"phone1": "12"}}),
]
bad_shape = []
for name, path, tok, body in cases:
    st, j = call(path, tok, body)
    ok = st >= 400 and isinstance(j, dict) and isinstance(j.get("error"), str) and j.get("error") and isinstance(j.get("code"), int) and j.get("code") == st
    if not ok: bad_shape.append((name, st, {k: j.get(k) for k in ("error", "code")}))
chk("كل ردود الخطأ بشكل واحد: error نص + code = كود الرد", not bad_shape, bad_shape[:4])

# ===== ٥.١.١: نفس القواعد على المسارين =====
st1, j1 = call("/api/member/edit", mas, {"id": 9004, "patch": {"phone1": "123"}})
st2, j2 = call("/api/editreq", lim, {"member": 9004, "changes": {"phone1": "123"}, "reason": "س"})
chk("نفس القيمة الغلط مرفوضة على المسارين", st1 == 400 and st2 == 400, "%s/%s" % (st1, st2))
chk("ونفس رسالة الخطأ", (j1.get("error") or "") == (j2.get("error") or ""), "%s | %s" % ((j1.get("error") or "")[:40], (j2.get("error") or "")[:40]))
chk("ومعاها اسم الحقل", j1.get("field") == "phone1" and j2.get("field") == "phone1", "%s/%s" % (j1.get("field"), j2.get("field")))
chk("وخريطة أخطاء لكل حقل", isinstance(j1.get("errors"), dict) and "phone1" in (j1.get("errors") or {}) and "phone1" in (j2.get("errors") or {}), "")

st3, j3 = call("/api/member/edit", mas, {"id": 9004, "patch": {"nid": "29901011234567", "birth": "2012-05-14"}})
chk("نفس قاعدة تطابق الرقم القومي مع الميلاد على مسار التعديل المباشر", st3 == 400 and "مطابق" in (j3.get("error") or ""), j3.get("error"))
st4, j4 = call("/api/editreq", lim, {"member": 9004, "changes": {"name": ""}, "reason": "س"})
chk("القيمة الفاضية مرفوضة", st4 == 400, st4)
st5, j5 = call("/api/editreq", lim, {"member": 9004, "changes": {"name": "ا" * 300}, "reason": "س"})
chk("القيمة الطويلة مرفوضة", st5 == 400, st5)

src = open("src/index.js", encoding="utf-8").read()
chk("دالة تحقق واحدة معرّفة وبتستخدمها المسارات", "validateFields" in src and src.count("validateFields(") >= 2, src.count("validateFields("))
chk("نقطة واحدة لكل الردود بتضيف code", 'if (body.code == null) body = Object.assign({}, body, { code: s });' in src, "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
