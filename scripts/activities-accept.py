#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة الأنشطة والشارات: إنشاء نشاط · تسجيل فرد بيفضل بعد التحديث · فصل فلوس المعسكر · منح شارة · الصلاحيات.

بيشتغل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس، وبينضّف وراه بالكامل.
  python3 scripts/activities-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.parse, urllib.error

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
ACT = "نشاط اختبار القبول"
BADGE = "شارة اختبار القبول"
KEY = "زهرات|904"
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


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def acts():
    st, j = req("/api/act")
    return j.get("acts") or []


def find_act():
    return next((a for a in acts() if a.get("name") == ACT), None)


def act_regs_db():
    return psql("SELECT count(*) FROM rel_camp_reg r JOIN rel_camp c ON c.id=r.camp_id WHERE c.name='%s'" % ACT)


def badges():
    st, j = req("/api/badges")
    return j.get("badges") or [], j.get("catalog") or []


def cleanup():
    for a in acts():
        if a.get("name") == ACT:
            req("/api/act", {"op": "remove", "id": a.get("id")})
    bl, cat = badges()
    for b in bl:
        if b.get("name") == BADGE:
            req("/api/badges", {"op": "del", "id": b.get("id")})
    bl2, cat2 = badges()
    for c in cat2:
        if c.get("name") == BADGE:
            req("/api/badges", {"op": "cat_del", "id": c.get("id")})


APP_ONLY = "قطاع اختبار الأنشطة"
APP_KEY = APP_ONLY + "|9921"
APP_MID = 99201


def cleanup_app_member():
    bl, cat = badges()
    for b in bl:
        if str(b.get("key") or "") == APP_KEY:
            req("/api/badges", {"op": "del", "id": b.get("id")})
    psql("DELETE FROM members WHERE id = %d" % APP_MID)


cleanup()
cleanup_app_member()
# فرد موجود في التطبيق ولسه مش في نسخة الشيت (مفيش k) — الشارة لازم تتحقق من جدول الأفراد
psql("INSERT INTO members(id,name,sector,roster_no) VALUES(%d,'فرد تجريبي تطبيق','%s',9921)" % (APP_MID, APP_ONLY))
try:
    # ---------- الأنشطة ----------
    st, j = req("/api/act")
    chk("GET /api/act بيرجع 200 وقايمة", st == 200 and isinstance(j.get("acts"), list), st)

    st, j = req("/api/act", {"op": "add", "name": ACT, "kind": "نشاط", "price": 999})
    a = next((x for x in (j.get("acts") or []) if x.get("name") == ACT), None)
    chk("إنشاء نشاط: 200 والنشاط ظهر", st == 200 and a is not None, st)
    chk("النشاط الجديد مفتوح ومفيش مسجلين", a and a.get("closed") is False and (a.get("regs") or []) == [], a and (a.get("closed"), a.get("regs")))
    chk("النشاط العادي سعره صفر (السعر للمعسكر بس)", a and float(a.get("price") or 0) == 0, a and a.get("price"))

    AID = a.get("id") if a else ""

    st, j = req("/api/act", {"op": "register", "id": AID, "key": KEY})
    chk("تسجيل فرد: 200", st == 200, st)
    a2 = find_act()
    chk("التسجيل بيفضل بعد إعادة التحميل", a2 and KEY in (a2.get("regs") or []), a2 and a2.get("regs"))
    chk("التسجيل اتكتب في جدول التسجيلات", act_regs_db() == "1", act_regs_db())
    chk("مبلغ التسجيل في نشاط عادي = صفر",
        psql("SELECT COALESCE(SUM(r.amount),0) FROM rel_camp_reg r JOIN rel_camp c ON c.id=r.camp_id WHERE c.name='%s'" % ACT) in ("0", "0.00"), "0")

    st, j = req("/api/campfin")
    exp0 = (j.get("totals") or {}).get("expected")
    req("/api/act", {"op": "register", "id": AID, "key": "كشافة|907"})
    st, j = req("/api/campfin")
    exp1 = (j.get("totals") or {}).get("expected")
    chk("فلوس المعسكر ماتأثرتش بالتسجيل في نشاط", exp0 == exp1, (exp0, exp1))
    req("/api/act", {"op": "unregister", "id": AID, "key": "كشافة|907"})

    st, j = req("/api/act", {"op": "register", "id": AID, "key": KEY})
    chk("تسجيل نفس الفرد تاني: مفيش تكرار", (find_act().get("regs") or []).count(KEY) == 1, find_act().get("regs"))

    st, j = req("/api/act", {"op": "register", "id": AID, "key": "قطاع وهمي|99999"})
    chk("تسجيل فرد مش موجود: مرفوض 404", st == 404, st)
    chk("الفرد الوهمي ماتكتبش في القايمة", "قطاع وهمي|99999" not in (find_act().get("regs") or []), find_act().get("regs"))

    st, j = req("/api/act", {"op": "close", "id": AID})
    chk("قفل النشاط: 200", st == 200 and (find_act() or {}).get("closed") is True, st)
    st, j = req("/api/act", {"op": "register", "id": AID, "key": "كشافة|901"})
    chk("النشاط المقفول بيرفض تسجيل جديد 400", st == 400 and "مقفول" in str(j.get("error") or ""), (st, j.get("error")))
    st, j = req("/api/act", {"op": "reopen", "id": AID})
    chk("فتح النشاط: 200", st == 200 and (find_act() or {}).get("closed") is False, st)
    st, j = req("/api/act", {"op": "register", "id": AID, "key": "كشافة|901"})
    chk("بعد الفتح التسجيل بيشتغل تاني", st == 200 and "كشافة|901" in (find_act().get("regs") or []), st)

    st, j = req("/api/act", {"op": "unregister", "id": AID, "key": KEY})
    chk("إلغاء التسجيل: الفرد اتشال", st == 200 and KEY not in (find_act().get("regs") or []), find_act().get("regs"))

    # ---------- الشارات ----------
    st, j = req("/api/badges")
    chk("GET /api/badges بيرجع شارات وكتالوج", st == 200 and "badges" in j and "catalog" in j, st)

    st, j = req("/api/badges", {"op": "cat_add", "name": BADGE})
    chk("إضافة شارة للكتالوج: 200", st == 200 and any(c.get("name") == BADGE for c in (j.get("catalog") or [])), st)
    st, j = req("/api/badges", {"op": "cat_add", "name": BADGE})
    chk("نفس الشارة تاني: مرفوضة", st == 400, (st, j.get("error")))
    bl, cat = badges()
    CID = next((c.get("id") for c in cat if c.get("name") == BADGE), 0)

    st, j = req("/api/badges", {"op": "add", "key": KEY, "cat": CID})
    granted = [b for b in (j.get("badges") or []) if b.get("name") == BADGE]
    chk("منح الشارة لفرد: 200", st == 200 and len(granted) == 1, st)
    chk("المنح متسجل باسم الفرد", granted and (granted[0].get("member") or "").strip() != "", granted and granted[0].get("member"))
    chk("المنح متسجل بتاريخ", granted and bool(granted[0].get("ts")), granted and granted[0].get("ts"))
    st, j = req("/api/badges", {"op": "add", "key": KEY, "cat": CID})
    chk("نفس الشارة لنفس الفرد: مرفوضة", st == 400, (st, j.get("error")))
    st, j = req("/api/badges", {"op": "add", "key": APP_KEY, "cat": CID})
    app_granted = [b for b in (j.get("badges") or []) if str(b.get("key") or "") == APP_KEY]
    chk("منح شارة لفرد موجود في التطبيق ومش في الشيت: مسموح", st == 200 and len(app_granted) == 1, (st, j.get("error")))
    chk("المنح اتسجل باسم الفرد من جدول الأفراد",
        app_granted and (app_granted[0].get("member") or "").strip() == "فرد تجريبي تطبيق", app_granted and app_granted[0].get("member"))
    if app_granted:
        req("/api/badges", {"op": "del", "id": app_granted[0].get("id")})

    st, j = req("/api/badges", {"op": "cat_del", "id": CID})
    chk("حذف شارة ممنوحة من الكتالوج: ممنوع", st == 400 and "ممنوع" in str(j.get("error") or ""), (st, j.get("error")))

    BID = granted[0].get("id") if granted else 0
    st, j = req("/api/badges", {"op": "del", "id": BID})
    chk("حذف المنح: 200 والشارة اتشالت", st == 200 and not any(b.get("name") == BADGE for b in (j.get("badges") or [])), st)
    st, j = req("/api/badges", {"op": "cat_del", "id": CID})
    chk("بعد حذف المنح: حذف الشارة من الكتالوج بقى مسموح", st == 200, st)

    # ---------- حذف النشاط ----------
    st, j = req("/api/act", {"op": "remove", "id": AID})
    chk("حذف النشاط: 200 واتشال", st == 200 and find_act() is None, st)
    chk("تسجيلات النشاط اتمسحت معاه", act_regs_db() == "0", act_regs_db())

    # ---------- الصلاحيات ----------
    st, j = req("/api/act", None, "view")
    chk("عرض فقط: بيقرا الأنشطة (200)", st == 200 and "acts" in j, st)
    st, j = req("/api/act", {"op": "add", "name": ACT + " ٢", "kind": "نشاط"}, "view")
    chk("عرض فقط: إنشاء نشاط ممنوع 403", st == 403, st)
    st, j = req("/api/badges", {"op": "cat_add", "name": BADGE + " ٢"}, "view")
    chk("عرض فقط: إضافة شارة ممنوعة 403", st == 403, st)
    st, j = req("/api/act", None, "none")
    chk("بدون صلاحيات: الأنشطة ممنوعة 403", st == 403, st)
    st, j = req("/api/badges", None, "none")
    chk("بدون صلاحيات: الشارات ممنوعة 403", st == 403, st)

    # ---------- الشاشة ----------
    rq = urllib.request.Request(BASE + "/app/activities.html")
    with urllib.request.urlopen(rq, timeout=20) as r:
        html = r.read().decode("utf-8", "replace")
    chk("صفحة الأنشطة بتتحمّل", r.status == 200 and "activities.js" in html, r.status)
    chk("فيها كارت نشاط جديد وحقول التسجيل",
        all(x in html for x in ('id="newcard"', 'id="aname"', 'id="akind"', 'id="rsector"', 'id="bcat"')), True)
    chk("فيها تاب الأنشطة", 'href="activities.html"' in html, True)
finally:
    cleanup()
    cleanup_app_member()

chk("التنضيف: مفيش نشاط اختبار فاضل", find_act() is None, find_act())
bl, cat = badges()
chk("التنضيف: مفيش شارة اختبار فاضلة",
    not any(c.get("name", "").startswith(BADGE) for c in cat) and not any(b.get("name", "").startswith(BADGE) for b in bl), len(cat))

chk("التنضيف: فرد التطبيق التجريبي اتشال", psql("SELECT count(*) FROM members WHERE id = %d" % APP_MID) == "0", APP_MID)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
