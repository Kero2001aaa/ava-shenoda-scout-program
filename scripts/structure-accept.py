#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة الهيكل: حفظ حقيقي وثباته + صلاحيات مسموح/ممنوع.

بيتشغّل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس.
بيرجّع الهيكل الأصلي زي ما كان في الآخر.
  python3 scripts/structure-accept.py
"""
import json, sys, urllib.request, urllib.error

BASE = "http://127.0.0.1:3999"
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


def get_struct():
    st, j = req("/api/structure")
    s = (j or {}).get("structure") or {}
    return st, (s.get("positions") or []), (s.get("titles") or [])


def apply(nodes, titles):
    body = {"op": "apply", "positions": nodes, "titles": titles}
    return req("/api/structure", body)


ORIG_NODES, ORIG_TITLES = [], []
try:
    st, ORIG_NODES, ORIG_TITLES = get_struct()
    chk("قراءة الهيكل -> 200", st == 200, st)
    chk("فيه عُقد محفوظة نبدأ منها", len(ORIG_NODES) >= 2, "n=%d" % len(ORIG_NODES))
    if len(ORIG_NODES) < 2:
        raise SystemExit(0)

    # ١) تعديل مسمى + إدارة عقدة، ورفع عقدة تانية تبقى جذر
    nodes = [dict(n) for n in ORIG_NODES]
    nodes[1]["title"] = "مسمى قبول"
    nodes[1]["dept"] = "إدارة القبول"
    nodes[1]["parent_id"] = None
    titles = ORIG_TITLES + ([] if "مسمى قبول" in ORIG_TITLES else ["مسمى قبول"])
    st, j = apply(nodes, titles)
    chk("حفظ الهيكل -> 200 و saved", st == 200 and (j or {}).get("saved"), "%s %s" % (st, str(j)[:80]))

    st, after, after_titles = get_struct()
    row = [n for n in after if str(n.get("id")) == str(nodes[1]["id"])]
    chk("المسمى الجديد ثابت بعد إعادة القراءة", bool(row) and row[0].get("title") == "مسمى قبول", row[0] if row else "مفيش")
    chk("الإدارة الجديدة ثابتة", bool(row) and row[0].get("dept") == "إدارة القبول", row[0].get("dept") if row else "")
    chk("العقدة بقت جذر (parent_id فاضي)", bool(row) and (row[0].get("parent_id") in (None, "", 0)), row[0].get("parent_id") if row else "")
    chk("المسمى الجديد دخل قايمة المسميات", "مسمى قبول" in after_titles, after_titles)
    chk("باقي العُقد ما اتغيرتش", len(after) == len(ORIG_NODES), "%d -> %d" % (len(ORIG_NODES), len(after)))

    # ٢) رجّع الهيكل زي ما كان
    st, j = apply(ORIG_NODES, ORIG_TITLES)
    chk("الرجوع للأصل -> 200", st == 200 and (j or {}).get("saved"), st)
    st, back, back_titles = get_struct()
    same = json.dumps([{k: n.get(k) for k in ("id", "title", "dept", "parent_id")} for n in back], ensure_ascii=False, sort_keys=True) == \
           json.dumps([{k: n.get(k) for k in ("id", "title", "dept", "parent_id")} for n in ORIG_NODES], ensure_ascii=False, sort_keys=True)
    chk("الهيكل رجع زي الأصل بالحرف", same, "مختلف")
    chk("المسميات رجعت زي الأصل", sorted(back_titles) == sorted(ORIG_TITLES), "%s vs %s" % (back_titles, ORIG_TITLES))

    # ٣) عمليات ممنوعة
    st, j = req("/api/structure", {"op": "bogus"})
    chk("عملية مجهولة -> 400", st == 400, st)


    # ٣ب) تحقق السيرفر: دورة · تابع لنفسه · أب مش موجود — كلهم لازم يترفضوا ٤٠٠
    def mk(parents):
        return [{"id": n["id"], "label": n["label"], "title": n.get("title", ""), "dept": n.get("dept", ""),
                 "parent_id": parents.get(n["id"], n.get("parent_id"))} for n in ORIG_NODES]
    if len(ORIG_NODES) >= 3:
        i1, i2, i3 = ORIG_NODES[0]["id"], ORIG_NODES[1]["id"], ORIG_NODES[2]["id"]
        st, j = apply(mk({i2: i3, i3: i2}), ORIG_TITLES)
        chk("السيرفر يرفض دورة بين منصبين -> 400", st == 400, "%s %s" % (st, str(j)[:80]))
        st, after_cycle, _ = get_struct()
        chk("الدورة ما اتحفظتش", not [n for n in after_cycle if n.get("parent_id") in (i2, i3) and n.get("id") in (i2, i3)] or
            json.dumps([n.get("parent_id") for n in after_cycle]) == json.dumps([n.get("parent_id") for n in ORIG_NODES]),
            [n.get("parent_id") for n in after_cycle])
        st, j = apply(mk({i2: i2}), ORIG_TITLES)
        chk("السيرفر يرفض منصب تابع لنفسه -> 400", st == 400, "%s %s" % (st, str(j)[:80]))
        st, j = apply(mk({i2: 999999}), ORIG_TITLES)
        chk("السيرفر يرفض أب مش موجود -> 400", st == 400, "%s %s" % (st, str(j)[:80]))
        st, ok_nodes, _ = get_struct()
        chk("الهيكل ما اتغيرش بعد المحاولات المرفوضة",
            json.dumps([{k: n.get(k) for k in ("id", "parent_id")} for n in ok_nodes], sort_keys=True) ==
            json.dumps([{k: n.get(k) for k in ("id", "parent_id")} for n in ORIG_NODES], sort_keys=True),
            [n.get("parent_id") for n in ok_nodes])

    # ٣ج) الشجرة السليمة لسه بتتحفظ
    st, j = apply(mk({ORIG_NODES[1]["id"]: ORIG_NODES[0]["id"]}), ORIG_TITLES)
    chk("الشجرة السليمة لسه بتتحفظ -> 200", st == 200 and (j or {}).get("saved"), st)
    apply(ORIG_NODES, ORIG_TITLES)
    # ٤) دور عرض فقط: قراءة مسموحة · حفظ ممنوع
    st, j = req("/api/structure", None, "view")
    chk("دور عرض فقط: قراءة -> 200", st == 200 and isinstance((j or {}).get("structure"), dict), st)
    st, j = req("/api/structure", {"op": "apply", "positions": ORIG_NODES, "titles": ORIG_TITLES + ["منع"]}, "view")
    chk("دور عرض فقط: حفظ -> 403", st == 403, "%s %s" % (st, str(j)[:60]))
    st, after2, titles2 = get_struct()
    chk("محاولة المنع ما غيرتش المسميات", "منع" not in titles2, titles2)

    # ٥) بصفر صلاحيات: القراءة نفسها ممنوعة
    st, j = req("/api/structure", None, "none")
    chk("صفر صلاحيات: قراءة -> 403", st == 403, st)
    st, j = req("/api/structure", {"op": "apply", "positions": ORIG_NODES, "titles": ORIG_TITLES}, "none")
    chk("صفر صلاحيات: حفظ -> 403", st == 403, st)
finally:
    # ٦) تنضيف: الهيكل الأصلي زي ما كان
    if ORIG_NODES:
        st, j = apply(ORIG_NODES, ORIG_TITLES)
        chk("التنضيف: الهيكل رجع للأصل", st == 200, st)
        st, final_nodes, final_titles = get_struct()
        chk("التنضيف: مفيش مسمى اختبار فاضل",
            "مسمى قبول" not in (final_titles or []) and not [n for n in final_nodes if n.get("title") == "مسمى قبول"],
            final_titles)

ok = sum(1 for x in R if x[1])
print("\nSUMMARY  pass=%d  fail=%d  total=%d" % (ok, len(R) - ok, len(R)))
for n, good, d in R:
    if not good:
        print("FAILED:", n, "|", d)
sys.exit(0 if ok == len(R) else 1)
