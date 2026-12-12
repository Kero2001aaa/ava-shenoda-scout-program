"""مفاتيح حالة الفرد: غير النشط مستبعد افتراضيًا، والأدمن يقلبه من الإعدادات فيتحرك كل رقم متأثر.

بيتحقق من: العدّ · الفلوس · تنبيهات الغياب.
"""
import json, os, subprocess, urllib.request, urllib.error

BASE = os.environ.get("BASE", "http://127.0.0.1:3999")
TOK = open("/tmp/tok_test.txt").read().strip()
URI = open("/tmp/test_uri.txt").read().strip()
SEC = "كشافة"
P = F = 0


def api(path, method="GET", body=None):
    req = urllib.request.Request(BASE + path, method=method,
        headers={"x-scout-session": TOK, "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def sql(q):
    return subprocess.run(["psql", URI, "-tAc", q], capture_output=True, text=True).stdout.strip()


def rule(key, val):
    sql(f"update rules set value = '{val}' where key = '{key}'")


def check(name, cond, detail=""):
    global P, F
    if P is not None:
        pass
    if cond: P += 1
    else: F += 1
    print(("PASS " if cond else "FAIL ") + name + (("  [" + str(detail) + "]") if detail else ""))


def mk(name, status, nid):
    st, r = api("/api/member/add", "POST", {"name": name, "sector": SEC, "stage": "أولى اعدادي",
                                            "birth": "2010-01-01", "status": status, "nid": nid, "req": 100})
    return r.get("id")


sql("delete from rel_attendance where member_id in (select id from members where name like 'فحص حالة%')")
sql("delete from rel_member_fee where fee_id = 'fee-sw'")
sql("delete from lk_fee where id = 'fee-sw'")
sql("delete from members where name like 'فحص حالة%'")
sql("delete from lk_meeting where name like 'فحص حالة%'")
base_counts = api("/api/counts")[1].get("members")
base_sum = api("/api/summary")[1].get("totals", {})

# مساهمة الموجود أصلًا في «المطلوب» (فيه فرد محذوف في البيانات المرجعية) — بتتقاس قبل أي بيانات جديدة وتتشال من المقارنة
rule("inactive_money", "1"); _m_on0 = float(api("/api/summary")[1].get("totals", {}).get("req", 0) or 0)
rule("inactive_money", "0"); _m_off0 = float(api("/api/summary")[1].get("totals", {}).get("req", 0) or 0)
_base_gap = _m_on0 - _m_off0
id_on = mk("فحص حالة نشط", "نشط", "30001010100011")
id_off = mk("فحص حالة غير نشط", "غير نشط", "30001010100022")
assert id_on and id_off, "مقدرتش أضيف أفراد الفحص"

# ===== العدّ =====
rule("inactive_counts", "1")
c1 = api("/api/counts")[1].get("members")
rule("inactive_counts", "0")
c0 = api("/api/counts")[1].get("members")
# «غير نشط» عند البرنامج بتشمل المحذوف والمجمد (memberStatusOf بتحوّلهم)، فالعدّ لازم يطابق نفس التعريف
inactive_n = int(sql("select count(*) from members where status in ('غير نشط','محذوف','مجمد')") or 0)
check("مفتاح العدّ بيزود العدد بعدد غير النشط", c1 == c0 + inactive_n,
      f"off={c0} on={c1} inactive={inactive_n}")

# ===== الفلوس =====
# المطلوب بقى من الرسوم: نعرّف رسم ثابت ونربطه بالفرد غير النشط الأول، وبعدين نقيس المفتاحين
sql("insert into lk_fee(id,name,kind,price,year_label,active,sort) values ('fee-sw','رسم فحص','fixed',700,'2026',true,9) on conflict (id) do nothing")
sql("insert into rel_member_fee(id,member_id,fee_id,ts,who) select (select coalesce(max(id),0)+1 from rel_member_fee), %d, 'fee-sw', now(), 'test' where not exists (select 1 from rel_member_fee where member_id=%d and fee_id='fee-sw')" % (id_off, id_off))
rule("inactive_money", "1")
m1 = api("/api/summary")[1].get("totals", {})
rule("inactive_money", "0")
m0 = api("/api/summary")[1].get("totals", {})
# المطلوب بيتكوّن من مبلغ مطلوب على الفرد + أسعار الرسوم المرتبطة بيه، والحالتين «غير نشط» و«محذوف» و«مجمد» كلهم داخلين
# المطلوب الخاص بالفرد اللي الاختبار عمله بنفسه: مبلغه المطلوب + أسعار الرسوم المرتبطة بيه
inactive_req = float(sql("select coalesce(m.req,0) + coalesce((select sum(f.price) from rel_member_fee rmf join lk_fee f on f.id=rmf.fee_id where rmf.member_id=m.id),0) from members m where m.id=%d" % id_off) or 0)
check("مفتاح الفلوس بيزود المطلوب بمقدار مستحقات غير النشط", (float(m1.get("req", 0)) - float(m0.get("req", 0))) - _base_gap == inactive_req,
      f"off={m0.get('req')} on={m1.get('req')} inactive_req={inactive_req}")
check("مفتاح الفلوس مش بيغيّر العدّ", m1.get("n") == m0.get("n"), f"{m0.get('n')} vs {m1.get('n')}")

# ===== تنبيهات الغياب =====
for d in ["2027-05-07", "2027-05-14", "2027-05-21", "2027-05-28", "2027-06-04"]:
    api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": d, "event": "فحص حالة غياب",
                             "marks": [{"key": str(id_off), "status": "absent"}]})
rule("inactive_absence", "0")
f0 = [x["member_id"] for x in api("/api/att/chain")[1].get("flagged", [])]
rule("inactive_absence", "1")
f1 = [x["member_id"] for x in api("/api/att/chain")[1].get("flagged", [])]
check("غير النشط مش في تنبيهات الغياب افتراضيًا", id_off not in f0, f0[:5])
check("مفتاح الغياب بيظهره لما يتفتح", id_off in f1, f1[:5])

# ===== رجوع للحالة الأصلية وتنضيف =====
for k in ("inactive_counts", "inactive_money", "inactive_absence"):
    rule(k, "0")
sql("delete from rel_attendance where member_id in (select id from members where name like 'فحص حالة%')")
sql("delete from lk_meeting where name like 'فحص حالة%'")
sql("delete from rel_member_fee where fee_id = 'fee-sw'")
sql("delete from lk_fee where id = 'fee-sw'")
sql("delete from members where name like 'فحص حالة%'")
after = api("/api/counts")[1].get("members")
check("بعد التنضيف العدد رجع زي الأول", after == base_counts, f"{after} vs {base_counts}")
check("عدد الأفراد في القاعدة ٢٥٨١", sql("select count(*) from members") == "2581", sql("select count(*) from members"))

print(f"\n{P} passed, {F} failed")
raise SystemExit(1 if F else 0)
