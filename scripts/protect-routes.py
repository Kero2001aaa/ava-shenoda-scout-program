#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""٣.٢.٢ حماية كل مسار: كل مسار /api بيرجع ٤٠١ أو ٤٠٣ من غير صلاحية، إلا المسارات العامة المعروفة.
  python3 scripts/protect-routes.py            # تقرير + فحص
  python3 scripts/protect-routes.py --list     # يطبع المسارات بس
"""
import json, os, re, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")

# مسارات عامة بالتصميم: الدخول والخروج، الاستعادة، الصحة، النداء العام، والزيارة.
# /api/export/reference عام بقرار تصميم: مستند شرح ثابت مكتوب في الكود، مفيش فيه
# ولا بيانات فرد ولا رقم تليفون ولا رقم قومي — والفحص تحت بيتأكد من ده كل مرة.
PUBLIC = {
    "/api/login", "/api/logout", "/api/me", "/api/health", "/api/forgot",
    "/api/reset/code", "/api/reset/use", "/api/reset/cancel", "/api/sectors-public",
    "/api/verify/status", "/api/visit", "/api/wa/inbound",
    # بوابات التأسيس: بتقفل نفسها أول ما يبقى فيه حساب/بيانات (بترجع ٤٠٩/٤٠٠ بعدها)
    "/api/first-run", "/api/setup",
    # التسجيل العام: بيعمل حساب «مستني موافقة» ومش بيدخل البرنامج
    "/api/signup",
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:120] + "]" if detail != "" else ""))


def routes():
    s = open(os.path.join(ROOT, "src", "index.js"), encoding="utf-8").read()
    return sorted(set(re.findall(r'p === "(/api/[^"]+)"', s)))


def call(path, tok=None):
    rq = urllib.request.Request(BASE + path, data=b"{}", method="POST")
    rq.add_header("content-type", "application/json")
    if tok:
        rq.add_header("cookie", "scout_sid=" + tok)
    try:
        with urllib.request.urlopen(rq, timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception as e:
        return "ERR:" + type(e).__name__


def main():
    rs = routes()
    if "--list" in sys.argv:
        print("\n".join(rs))
        return 0
    tok = open("/tmp/tok_limited_fx.txt").read().strip()
    chk("عدد مسارات الـAPI ٨٨", len(rs) == 88, len(rs))

    open_anon, open_lim, bad = [], [], []
    for p in rs:
        a = call(p)
        b = call(p, tok)
        c = call(p, "bogus-token-123")
        if p in PUBLIC:
            continue
        if a not in (401, 403):
            open_anon.append((p, a))
        if b not in (401, 403):
            open_lim.append((p, b))
        if c not in (401, 403):
            bad.append((p, c))
    chk("مفيش مسار محمي بيرجع غير ٤٠١/٤٠٣ من غير تسجيل دخول", not open_anon, open_anon[:6])
    chk("مفيش مسار محمي بيفتح لدور بلا صلاحية", not open_lim, open_lim[:6])
    chk("كل مسار محمي بيرفض توكن غلط", not bad, bad[:6])
    chk("كل المسارات المحمية اتفحصت", len(rs) - len(PUBLIC) == 88 - len(PUBLIC), len(rs) - len(PUBLIC))

    # بوابات التأسيس مقفولة بعد ما البرنامج اتعمّر
    a1 = call("/api/first-run")
    a2 = call("/api/setup")
    chk("بوابة أول مرة مقفولة بعد التأسيس", a1 in (409, 400, 403), a1)
    chk("بوابة الإعداد مقفولة بعد التأسيس", a2 in (409, 400, 403), a2)

    # مستند المرجع: مقفول بصلاحية التصدير، والأدمن بيوصله
    import re as _re
    rq = urllib.request.Request(BASE + "/api/export/reference")
    rq.add_header("cookie", "scout_sid=" + open("/tmp/tok_master_fx.txt").read().strip())
    try:
        with urllib.request.urlopen(rq, timeout=20) as r:
            html = r.read().decode("utf-8", "replace")
        chk("مستند المرجع مفيهوش أرقام تليفونات", not _re.search(r"01[0-9]{9}", html), "")
        chk("مستند المرجع مفيهوش أرقام قومية", not _re.search(r"[0-9]{14}", html), "")
    except Exception as e:
        chk("مستند المرجع بيرد للأدمن", False, type(e).__name__)
    ok = sum(1 for _, c, _ in R if c)
    print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
    return 0 if ok == len(R) else 1


sys.exit(main())
