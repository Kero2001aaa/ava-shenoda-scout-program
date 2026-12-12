#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول ٤.٧.٢: موافقات المخزن — اعتماد ورفض رجوع العهدة من أول لآخر، والشاشة بتطلب سبب الرفض.
على قاعدة نسخة معزولة، وبيسترجّع اللي عمله.
  python3 scripts/store-approvals-accept.py
"""
import json, os, subprocess, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("ACC_BASE", "http://127.0.0.1:3999")
URI = open("/tmp/test_uri_fixture.txt").read().strip()
def _login():
    rq = urllib.request.Request(BASE + "/api/login", data=json.dumps({"pass": "TestMaster123!"}).encode(), method="POST")
    rq.add_header("content-type", "application/json")
    with urllib.request.urlopen(rq, timeout=30) as r:
        for c in (r.headers.get_all("set-cookie") or []):
            if c.startswith("scout_auth="):
                return c.split(";")[0]
    return ""


# صلاحية «اعتماد الرجوع» مش ممنوحة لحساب الفحص، فبنستخدم جلسة الأدمن الرئيسي (كل الصلاحيات)
TOK = _login().replace("scout_auth=", "")
R = []


def chk(name, cond, detail=""):
    R.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + ("   [" + str(detail)[:150] + "]" if detail != "" else ""))


def psql(q):
    r = subprocess.run(["psql", URI, "-At", "-c", q], capture_output=True, text=True)
    return (r.stdout or "").strip()


def post(body):
    rq = urllib.request.Request(BASE + "/api/store", data=json.dumps(body).encode(), method="POST")
    rq.add_header("cookie", "scout_auth=" + TOK)
    rq.add_header("content-type", "application/json")
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "{}")
        except Exception:
            return e.code, {}


ITEM = 9001
MEMBER = int(psql("select id from members order by id limit 1"))
psql("delete from rel_custody where item_id = %d" % ITEM)
psql("delete from lk_item where id = %d" % ITEM)
psql("insert into lk_item(id, name, qty, type, needs_approval, opening) values (%d, 'صنف فحص الموافقات', 10, 'بيرجع', true, 10)" % ITEM)
chk("صنف الفحص اتعمل بعلم «يحتاج اعتماد»", psql("select needs_approval::text from lk_item where id=%d" % ITEM) == "true", "")

# ١) سحب ثم طلب رجوع
st, j = post({"op": "out", "id": ITEM, "qty": 2, "who": "فرد تجريبي", "activity": "فحص", "note": ""})
chk("تسجيل سحب نجح", st == 200 and (j or {}).get("ok") is True, (st, str(j)[:70]))
mv = int(psql("select coalesce(max(id),0) from rel_custody where item_id=%d" % ITEM) or 0)
st, j = post({"op": "return", "moveId": mv, "note": "سليمة"})
chk("طلب الرجوع نجح", st == 200 and (j or {}).get("ok") is True, (st, str(j)[:70]))
ret = int(psql("select coalesce(max(id),0) from rel_custody where out_id=%d" % mv) or 0)
chk("الرجوع بقى «مستني موافقة»", psql("select state from rel_custody where id=%d" % ret) == "مستني موافقة", psql("select state from rel_custody where id=%d" % ret))

# ٢) صندوق الاعتماد بيوريه
st, j = post({"op": "inbox"})
ids = [int(x.get("id") or 0) for x in ((j or {}).get("pending") or [])]
chk("صندوق الاعتماد بيوري الرجوع المستني", st == 200 and ret in ids, (st, ids[:5]))
row = [x for x in ((j or {}).get("pending") or []) if int(x.get("id") or 0) == ret]
chk("الصندوق بيوري اسم الصنف واللي سجّل السحب", bool(row) and row[0].get("item") == "صنف فحص الموافقات" and bool(row[0].get("who")), ((row or [{}])[0].get("item"), (row or [{}])[0].get("who")))

# ٣) الاعتماد
st, j = post({"op": "approve", "moveId": ret})
chk("الاعتماد نجح", st == 200 and (j or {}).get("ok") is True, (st, str(j)[:70]))
chk("الرجوع بقى «رجوع سليم»", psql("select state from rel_custody where id=%d" % ret) == "رجوع سليم", psql("select state from rel_custody where id=%d" % ret))
chk("اتسجل مين اعتمد", psql("select coalesce(decided_by,'') from rel_custody where id=%d" % ret) != "", psql("select decided_by from rel_custody where id=%d" % ret))
st, j = post({"op": "approve", "moveId": ret})
chk("اعتماد تاني لنفس الرجوع بيترفض", st == 409, st)

# ٤) الرفض
st, j = post({"op": "out", "id": ITEM, "qty": 1, "who": "فرد تجريبي", "activity": "فحص", "note": ""})
mv2 = int(psql("select coalesce(max(id),0) from rel_custody where item_id=%d" % ITEM) or 0)
post({"op": "return", "moveId": mv2, "note": "ناقصة"})
ret2 = int(psql("select coalesce(max(id),0) from rel_custody where out_id=%d" % mv2) or 0)
st, j = post({"op": "reject", "moveId": ret2})
chk("الرفض من غير سبب بيترفض (400)", st == 400 and "سبب" in str((j or {}).get("error") or ""), (st, str(j)[:70]))
st, j = post({"op": "reject", "moveId": ret2, "reason": "الحاجة رجعت مكسورة"})
chk("الرفض بسبب نجح", st == 200 and (j or {}).get("ok") is True, (st, str(j)[:70]))
chk("الرجوع بقى «مرفوض» والسبب متسجل", psql("select state||'|'||coalesce(reject_reason,'') from rel_custody where id=%d" % ret2) == "مرفوض|الحاجة رجعت مكسورة", psql("select state||'|'||coalesce(reject_reason,'') from rel_custody where id=%d" % ret2))
chk("الحاجة فضلت عهدة على اللي سحبها", psql("select state from rel_custody where id=%d" % mv2) == "عهدة", psql("select state from rel_custody where id=%d" % mv2))

# ٥) الشاشة
ui = open(os.path.join(ROOT, "public", "app-live.js"), encoding="utf-8").read()
chk("الشاشة بتطلب سبب قبل الرفض", "سبب الرفض (مطلوب)" in ui and "reason: why.trim()" in ui, "")
chk("الشاشة بتمنع الرفض من غير سبب", "اكتب سبب الرفض" in ui, "")
chk("الشاشة فيها اعتماد ورفض للمرتجعات", "data-ok" in ui and "data-rej" in ui and "مستني موافقة" in ui, "")

# تنظيف
psql("delete from rel_custody where item_id = %d" % ITEM)
psql("delete from lk_item where id = %d" % ITEM)
chk("التنظيف شال صنف الفحص", psql("select count(*) from lk_item where id=%d" % ITEM) == "0", "")

ok = sum(1 for _, c, _ in R if c)
print("\n%d/%d نجح · %d فشل" % (ok, len(R), len(R) - ok))
sys.exit(0 if ok == len(R) else 1)
