"""المرحلة ٧ — ثوابت الحضور والافتقاد (A1–A7).

كل ثابت بيتأكد من سلوك الكود على قاعدة الاختبار، مش من شكل بيانات معيّن.
"""
import json, os, subprocess, urllib.request, urllib.error, uuid

BASE = os.environ.get("BASE", "http://127.0.0.1:3999")
TOK = open("/tmp/tok_test.txt").read().strip()
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
SEC = os.environ.get("SECTOR", "كشافة")
P = F = 0


def api(path, method="GET", body=None, tok=None):
    req = urllib.request.Request(BASE + path, method=method,
        headers={"x-scout-session": tok or TOK, "content-type": "application/json"},
        data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def sql(q):
    return subprocess.run(["psql", URI, "-tAc", q], capture_output=True, text=True).stdout.strip()


def check(name, cond, detail=""):
    global P, F
    if cond: P += 1
    else: F += 1
    print(("PASS " if cond else "FAIL ") + name + (("  [" + str(detail) + "]") if detail else ""))


def keys(n):
    rows = sql(f"select roster_no from members where sector = '{SEC}' order by roster_no limit {n}").split()
    return [SEC + "|" + r for r in rows]


money_hash = lambda: sql("select md5(string_agg(id||':'||coalesce(paid::text,'')||':'||coalesce(p1::text,'')||':'||coalesce(p2::text,'')||':'||coalesce(p3::text,''),',' order by id)) from members")
limit = int(sql("select coalesce(nullif((select value from rules where key='absence_limit'),''),'4')") or 4)

# الفحص بينضّف صفوفه هو بس (اجتماعات اسمه «فحص ...») قبل ما يبدأ، فإعادة تشغيله بتدّي نفس النتيجة
sql("delete from rel_attendance where meeting_id in (select id from lk_meeting where name like 'فحص %')")
sql("delete from lk_meeting where name like 'فحص %'")

ks = keys(2)
assert len(ks) == 2, "محتاج فردين على الأقل في القطاع للفحص"
k1, k2 = ks
dates = ["2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29", "2027-02-05"]
before = money_hash()

# ===== A1: الاجتماع كيان، صف واحد لكل فرد، إعادة الحفظ بتحدّث =====
st, r1 = api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": dates[0], "event": "فحص A1",
                                  "marks": [{"key": k1, "status": "present"}, {"key": k2, "status": "absent"}]})
check("A1 الاجتماع بيتسجل", st == 200 and r1.get("saved") == 2, r1)
mid = r1.get("meetingId")
st, r2 = api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": dates[0], "event": "فحص A1",
                                  "marks": [{"key": k1, "status": "absent"}, {"key": k2, "status": "absent"}]})
n_rows = sql(f"select count(*) from rel_attendance where meeting_id = {mid}")
check("A1 إعادة الحفظ بتحدّث نفس الصفوف", st == 200 and r2.get("meetingId") == mid and n_rows == "2", f"mid={mid} rows={n_rows}")
n_meet = sql(f"select count(*) from lk_meeting where name = 'فحص A1' and meeting_date = '{dates[0]}' and coalesce(sector,'') = '{SEC}'")
check("A1 مفيش اجتماع مكرر", n_meet == "1", n_meet)
st, bad = api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": dates[1], "event": "فحص A1",
                                   "marks": [{"key": k1, "status": "maybe"}]})
check("A1 حالة مش معروفة بترجع في bad_status", st == 200 and bad.get("bad_status") == [k1] and bad.get("saved") == 0, bad)

# ===== A3: الغياب المتتالي محسوب من ترتيب الاجتماعات =====
for i in range(1, len(dates)):
    api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": dates[i], "event": "فحص A3",
                             "marks": [{"key": k1, "status": "present"}, {"key": k2, "status": "absent"}]})
st, ch = api("/api/att/chain")
flagged = {x["member_id"]: x for x in ch.get("flagged", [])}
mid2 = int(sql(f"select id from members where sector = '{SEC}' and roster_no = {k2.split('|')[1]}"))
mid1 = int(sql(f"select id from members where sector = '{SEC}' and roster_no = {k1.split('|')[1]}"))
run2 = flagged.get(mid2, {}).get("run", 0)
check("A3 الغايب المتكرر اتحدد بعد العتبة", mid2 in flagged and run2 >= limit, f"run={run2} limit={limit}")
check("A3 الحاضر مش متحدد", mid1 not in flagged, flagged.get(mid1))
db_rows = int(sql("select count(*) from rel_attendance") or 0)
db_dates = int(sql("select count(distinct meeting_date) from rel_attendance") or 0)
check("A2 عدد الصفوف جاي من rel_attendance نفسها", int(ch.get("attendance_rows") or -1) == db_rows, f"api={ch.get('attendance_rows')} db={db_rows}")
check("A2 الاجتماعات جاية من تواريخ rel_attendance", len(ch.get("meetings") or []) == db_dates, f"api={len(ch.get('meetings') or [])} db={db_dates}")

# ===== A4: التنبيه معاه إجراء بيتسجل، وبيختفي لما الحضور يتحسن =====
st, c1 = api("/api/att/chain", "POST", {"member_id": mid2, "note": "فحص A4"})
check("A4 تسجيل إجراء المتابعة", st == 200 and c1.get("ok") is True, c1)
st, ch2 = api("/api/att/chain")
f2 = {x["member_id"]: x for x in ch2.get("flagged", [])}
check("A4 الإجراء ظاهر على التنبيه", bool(f2.get(mid2, {}).get("contacted")), f2.get(mid2))
api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": "2027-02-12", "event": "فحص A4",
                         "marks": [{"key": k1, "status": "present"}, {"key": k2, "status": "present"}]})
st, ch3 = api("/api/att/chain")
f3 = {x["member_id"]: x for x in ch3.get("flagged", [])}
check("A4 التنبيه بيختفي لما الحضور يتحسن", mid2 not in f3, f3.get(mid2))

# ===== A6: الصلاحيات =====
vtok = "view-" + uuid.uuid4().hex[:16]
uid = sql("select id from users where username = 't_r3'") or sql("select id from users where perms->>'edit' = 'none' limit 1")
if uid:
    sql(f"insert into sessions(token, uid, ts) values('{vtok}', '{uid}', now())")
    st, rr = api("/api/att", "POST", {"op": "meeting.save", "sector": SEC, "date": "2027-03-05", "event": "فحص A6", "marks": []}, tok=vtok)
    check("A6 دور عرض بياخد 403 على التسجيل", st == 403, f"{st} {rr}")
    sql(f"delete from sessions where token = '{vtok}'")
else:
    check("A6 دور عرض بياخد 403 على التسجيل", False, "مفيش حساب عرض للفحص")
req = urllib.request.Request(BASE + "/api/att", method="POST", headers={"content-type": "application/json"},
                             data=json.dumps({"op": "meeting.save"}).encode())
try:
    urllib.request.urlopen(req, timeout=60); code = 200
except urllib.error.HTTPError as e:
    code = e.code
check("A6 زائر بياخد 401", code == 401, code)

# ===== A7: الحذف بيشيل صفوف الاجتماع بس =====
other = sql(f"select count(*) from rel_attendance where meeting_id <> {mid}")
st, d1 = api("/api/att", "POST", {"op": "meeting.del", "id": mid})
check("A7 حذف الاجتماع", st == 200 and int(d1.get("deleted_rows") or 0) == 2, d1)
check("A7 صفوف الاجتماع اتشالت", sql(f"select count(*) from rel_attendance where meeting_id = {mid}") == "0")
check("A7 باقي الاجتماعات ما اتلمستش", sql(f"select count(*) from rel_attendance where meeting_id <> {mid}") == other, other)
check("A7 الاجتماع نفسه اتشال", sql(f"select count(*) from lk_meeting where id = {mid}") == "0")

# ===== A5: مفيش لمس للفلوس =====
check("A5 بصمة الفلوس زي ما هي", money_hash() == before, money_hash()[:8] + " vs " + before[:8])

print(f"\n{P} passed, {F} failed")
raise SystemExit(1 if F else 0)
