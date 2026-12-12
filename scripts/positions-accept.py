#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة المناصب: كتابة حقيقية على سجلات اصطناعية + صلاحيات مسموح/ممنوع.

بيتشغّل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس — مفيش أي بيانات حقيقية.
  python3 scripts/positions-accept.py
"""
import json, os, re, subprocess, sys, time, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
FIXTURE_URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:140] + "]" if detail != "" else ""), flush=True)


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
    r = subprocess.run(["psql", FIXTURE_URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()


SFX = str(int(time.time()))[-5:]
NAME = "فرد تجريبي منصب قبول"
LAB = ["منصب قبول أ " + SFX, "منصب قبول ب " + SFX]
MKEY = ""

try:
    # ٠) بيانات اصطناعية: فرد واحد جديد
    st, j = req("/api/member/add", {
        "name": NAME, "sector": "كشافة", "stage": "أولى اعدادي",
        "birth": "2012-03-03", "phone1": "0100000" + SFX[-4:],
        "nid": "3" + "120303" + "03" + ("%04d" % (int(SFX) % 9000)) + "5",
    })
    MKEY = (j or {}).get("key", "")
    chk("فرد اصطناعي اتعمل", st == 200 and bool(MKEY), "%s %s" % (st, str(j)[:80]))

    # ١) إضافة منصب + ثباتها بعد إعادة القراءة
    st, j = req("/api/positions", {"op": "add", "label": LAB[0]})
    PA = (j or {}).get("id")
    chk("إضافة منصب -> 200", st == 200 and bool(PA), "%s %s" % (st, str(j)[:60]))
    st, j = req("/api/positions")
    row = [x for x in (j.get("positions") or []) if str(x.get("id")) == str(PA)]
    chk("المنصب موجود بعد إعادة القراءة", st == 200 and bool(row), row[0] if row else "مش موجود")

    # ٢) نفس الاسم تاني -> ٤٠٠
    st, j = req("/api/positions", {"op": "add", "label": LAB[0]})
    chk("نفس الاسم مرفوض 400", st == 400, st)
    st, j = req("/api/positions", {"op": "add", "label": "   "})
    chk("اسم فاضي مرفوض 400", st == 400, st)

    # ٣) تعيين الفرد + ثباته
    st, j = req("/api/positions", {"op": "assign", "id": PA, "key": MKEY})
    chk("تعيين الفرد -> 200", st == 200 and (j or {}).get("ok"), str(j)[:60])
    st, j = req("/api/positions")
    row = [x for x in (j.get("positions") or []) if str(x.get("id")) == str(PA)]
    chk("التعيين ثابت بعد إعادة القراءة", bool(row) and row[0].get("member_key") == MKEY and bool(row[0].get("member_name")),
        row[0] if row else "مفيش صف")
    chk("العدّاد بيحسب المتعيّن", ((j.get("stats") or {}).get("assigned", 0)) >= 1, str(j.get("stats")))

    # ٤) منصب تاني + تعيين نفس الفرد -> ٤٠٠ (فرد واحد في منصبين ممنوع)
    st, j = req("/api/positions", {"op": "add", "label": LAB[1]})
    PB = (j or {}).get("id")
    chk("منصب تاني اتعمل", st == 200 and bool(PB), str(j)[:50])
    st, j = req("/api/positions", {"op": "assign", "id": PB, "key": MKEY})
    chk("فرد في منصبين -> 400", st == 400, st)
    st, j = req("/api/positions", {"op": "assign", "id": PA, "key": "وهمي|999"})
    chk("فرد مش موجود -> 404", st == 404, st)
    st, j = req("/api/positions", {"op": "assign", "id": 0, "key": MKEY})
    chk("من غير منصب -> 400", st == 400, st)

    # ٥) إفراغ + ثباته
    st, j = req("/api/positions", {"op": "clear", "id": PA})
    row = [x for x in (j.get("positions") or []) if str(x.get("id")) == str(PA)]
    chk("الإفراغ -> 200 والفرد اتشال", st == 200 and bool(row) and not row[0].get("member_key"), st)
    st, j = req("/api/positions")
    row = [x for x in (j.get("positions") or []) if str(x.get("id")) == str(PA)]
    chk("الإفراغ ثابت بعد إعادة القراءة", bool(row) and not row[0].get("member_key"), row[0] if row else "")

    # ٦) حذف + ثباته
    st, j = req("/api/positions", {"op": "del", "id": PB})
    chk("حذف المنصب -> 200", st == 200, st)
    st, j = req("/api/positions")
    chk("المحذوف مش راجع في القراءة",
        not [x for x in (j.get("positions") or []) if str(x.get("id")) == str(PB)], "لسه موجود")
    st, j = req("/api/positions", {"op": "del", "id": 0})
    chk("حذف من غير رقم -> 404 مش 500", st == 404, st)
    st, j = req("/api/positions", {"op": "bogus"})
    chk("عملية مجهولة -> 400", st == 400, st)

    # ٧) دور عرض فقط: قراءة مسموحة · كل كتابة ممنوعة
    st, j = req("/api/positions", None, "view")
    chk("دور عرض فقط يقرأ -> 200", st == 200 and isinstance(j.get("positions"), list), st)
    for body, what in (({"op": "add", "label": "منصب ممنوع " + SFX}, "إضافة"),
                       ({"op": "assign", "id": PA, "key": MKEY}, "تعيين"),
                       ({"op": "clear", "id": PA}, "إفراغ"),
                       ({"op": "del", "id": PA}, "حذف")):
        st, j = req("/api/positions", body, "view")
        chk("دور عرض فقط: %s -> 403" % what, st == 403, "%s %s" % (st, str(j)[:60]))
    st, j = req("/api/positions")
    chk("مفيش أثر من محاولات المنع",
        not [x for x in (j.get("positions") or []) if str(x.get("label", "")).startswith("منصب ممنوع")], "فيه أثر")

    # ٨) دور بصفر صلاحيات: القراءة نفسها ممنوعة
    st, j = req("/api/positions", None, "none")
    chk("صفر صلاحيات: قراءة -> 403", st == 403, st)
    st, j = req("/api/positions", {"op": "add", "label": "منصب صفر " + SFX}, "none")
    chk("صفر صلاحيات: إضافة -> 403", st == 403, st)
finally:
    # ٩) تنضيف كامل: المناصب والفرد الاصطناعي (المناصب محفوظة في kv مش في جدول، فالتنضيف بالـAPI)
    st, j = req("/api/positions")
    for p in (j.get("positions") or []):
        lab = str(p.get("label") or "")
        if lab.startswith("منصب قبول") or lab.startswith("منصب ممنوع") or lab.startswith("منصب صفر"):
            req("/api/positions", {"op": "del", "id": p.get("id")})
    psql("delete from members where name like 'فرد تجريبي منصب %'")
    st, j = req("/api/positions")
    left = [p for p in (j.get("positions") or []) if str(p.get("label") or "").startswith(("منصب قبول", "منصب ممنوع", "منصب صفر"))]
    chk("التنضيف: مفيش مناصب اختبار فاضلة", not left, str(left)[:80])
    mleft = psql("select count(*) from members where name like 'فرد تجريبي منصب %'")
    chk("التنضيف: مفيش أفراد اختبار فاضلين", mleft == "0", mleft)

ok = sum(1 for x in R if x[1])
print("\nSUMMARY  pass=%d  fail=%d  total=%d" % (ok, len(R) - ok, len(R)))
for n, good, d in R:
    if not good:
        print("FAILED:", n, "|", d)
sys.exit(0 if ok == len(R) else 1)
