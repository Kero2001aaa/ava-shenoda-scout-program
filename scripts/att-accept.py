#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قبول شاشة الحضور: تعليم حاضرين + رفض التاريخ المستقبلي (D-24) + حذف التسجيل + حذف الاجتماع + الصلاحيات.

بيشتغل على سيرفر شغّال وقاعدة العرض (scout_fixture) بس، وبينضّف وراه بالكامل.
  python3 scripts/att-accept.py
"""
import json, subprocess, sys, urllib.request, urllib.parse, urllib.error, datetime

BASE = "http://127.0.0.1:3999"
URI = open("/tmp/test_uri_fixture.txt").read().strip()
TOK = {
    "admin": open("/tmp/tok_master_fx.txt").read().strip(),
    "view": open("/tmp/tok_mixed_fx.txt").read().strip(),
    "none": open("/tmp/tok_limited_fx.txt").read().strip(),
}
SECTOR = "قطاع اختبار الحضور"
EVENT = "اجتماع اختبار الحضور"
M1, M2 = 99001, 99002
K1, K2 = SECTOR + "|9901", SECTOR + "|9902"
TODAY = datetime.date.today().isoformat()
TOMORROW = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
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


def att_rows(who="admin"):
    st, j = req("/api/att", None, who)
    return st, (j.get("att") or [])


def local_day(ts):
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.fromisoformat(str(ts).replace("Z", "+00:00")).astimezone(ZoneInfo("Africa/Cairo")).date().isoformat()
    except Exception:
        return str(ts)[:10]


def mine(rows):
    return [r for r in rows if str(r.get("key") or "") in (K1, K2)]


def rows_for(key):
    return psql("SELECT count(*) FROM rel_attendance a JOIN members m ON m.id=a.member_id "
                "WHERE m.sector='%s' AND m.roster_no=%s" % (SECTOR, key.split("|")[1]))


def cleanup():
    psql("DELETE FROM rel_attendance WHERE member_id IN (SELECT id FROM members WHERE sector='%s')" % SECTOR)
    psql("DELETE FROM lk_meeting WHERE name='%s'" % EVENT)
    psql("DELETE FROM members WHERE id IN (%d,%d)" % (M1, M2))


# ---------- تجهيز ----------
cleanup()
psql("INSERT INTO members(id,name,sector,roster_no) VALUES(%d,'فرد تجريبي حضور ١','%s',9901)" % (M1, SECTOR))
psql("INSERT INTO members(id,name,sector,roster_no) VALUES(%d,'فرد تجريبي حضور ٢','%s',9902)" % (M2, SECTOR))

try:
    # ---------- القراءة ----------
    st, rows = att_rows()
    chk("GET /api/att بيرجع 200", st == 200, st)
    chk("شكل السجل فيه id/key/event/ts",
        all(all(k in r for k in ("id", "key", "event", "ts")) for r in rows[:5]) if rows else True,
        len(rows))

    st, j = req("/api/members?limit=60&sector=" + urllib.parse.quote(SECTOR))
    chk("أفراد القطاع التجريبي بيوصلوا من /api/members", st == 200 and len(j.get("rows") or []) == 2,
        len(j.get("rows") or []))

    st, j = req("/api/data")
    secs = set()
    for r in (j.get("rows") or []):
        s = (r.get("sector") or r.get("s") or "").strip()
        if s:
            secs.add(s)
    chk("قايمة القطاعات في شاشة الحضور مش فاضية (/api/data فيه s)", len(secs) >= 3, len(secs))
    chk("القطاع التجريبي ظاهر في القايمة", SECTOR in secs, SECTOR in secs)

    # ---------- تعليم حاضرين ----------
    st, j = req("/api/att", {"op": "mark", "keys": [K1, K2], "event": EVENT, "date": TODAY})
    chk("تسجيل حاضرين: 200", st == 200, st)
    chk("تسجيل حاضرين: marked = 2", j.get("marked") == 2, j.get("marked"))
    chk("تسجيل حاضرين: meetingId موجود", int(j.get("meetingId") or 0) > 0, j.get("meetingId"))
    chk("تسجيل حاضرين: مفيش مفردات مش معروفة", not (j.get("unresolved") or []), j.get("unresolved"))
    MID = int(j.get("meetingId") or 0)

    st, rows = att_rows()
    got = [r for r in mine(rows) if local_day(r.get("ts")) == TODAY and r.get("event") == EVENT]
    chk("بعد التسجيل: صفّين للفردين بتاريخ النهارده", len(got) == 2, len(got))
    chk("الحالة متسجلة present", all(r.get("status") == "present" for r in got), [r.get("status") for r in got])
    chk("الاسم مش بيتبعت للشاشة كرقم قومي/تليفون",
        all(not any(k in r for k in ("nid", "phone1", "health")) for r in rows[:10]), "ok")

    st, j = req("/api/att", {"op": "mark", "keys": [SECTOR + "|9999"], "event": EVENT, "date": TODAY})
    chk("مفتاح مش موجود: بيرجع في unresolved", st == 200 and (j.get("unresolved") or []) == [SECTOR + "|9999"],
        j.get("unresolved"))
    chk("مفتاح مش موجود: مفيش صف اتضاف", j.get("marked") == 0, j.get("marked"))

    # ---------- D-24: ممنوع تاريخ مستقبلي ----------
    before = rows_for(K1)
    st, j = req("/api/att", {"op": "mark", "keys": [K1], "event": EVENT, "date": TOMORROW})
    chk("تاريخ مستقبلي: مرفوض برسالة", bool(j.get("error")), (j.get("error") or "")[:60])
    chk("تاريخ مستقبلي: مفيش صف اتكتب", rows_for(K1) == before, (before, rows_for(K1)))

    # ---------- حذف تسجيل ----------
    st, j = req("/api/att", {"op": "del", "key": K1, "date": TODAY})
    chk("حذف تسجيل فرد: 200", st == 200, st)
    chk("حذف تسجيل فرد: الصف اتشال", rows_for(K1) == "0", rows_for(K1))
    st, j = req("/api/att", {"op": "del", "key": K1, "date": TODAY})
    chk("حذف تسجيل مش موجود: 404", st == 404, st)

    # ---------- حذف الاجتماع ----------
    st, j = req("/api/att", {"op": "meeting.del", "id": MID})
    chk("حذف الاجتماع: 200", st == 200, st)
    chk("حذف الاجتماع: الصفوف التابعة اتشالت", rows_for(K2) == "0", rows_for(K2))
    st, j = req("/api/att", {"op": "meeting.del", "id": 999999999})
    chk("حذف اجتماع مش موجود: 404", st == 404, st)

    # ---------- السلسلة ----------
    st, j = req("/api/att/chain")
    chk("/api/att/chain بيرجع اجتماعات ومعدلات", st == 200 and "meetings" in j and "rates" in j, st)

    # ---------- الصلاحيات ----------
    st, j = req("/api/att", None, "view")
    chk("عرض فقط: بيقرا الحضور (200)", st == 200 and "att" in j, st)
    st, j = req("/api/att", {"op": "mark", "keys": [K1], "event": EVENT, "date": TODAY}, "view")
    chk("عرض فقط: التسجيل ممنوع (403)", st == 403, st)
    chk("عرض فقط: رسالة الرفض عربية", "ممنوع" in str(j.get("error") or ""), (j.get("error") or "")[:60])
    st, j = req("/api/att", None, "none")
    chk("بدون صلاحيات: القراءة ممنوعة (403)", st == 403, st)
    st, j = req("/api/att", {"op": "mark", "keys": [K1], "event": EVENT, "date": TODAY}, "none")
    chk("بدون صلاحيات: التسجيل ممنوع (403)", st == 403, st)

    # ---------- الشاشة ----------
    rq = urllib.request.Request(BASE + "/app/attendance.html")
    with urllib.request.urlopen(rq, timeout=20) as r:
        html = r.read().decode("utf-8", "replace")
    chk("صفحة الحضور بتتحمّل", r.status == 200 and "att.js" in html, r.status)
    chk("فيها تاب الحضور مفعّل", 'data-tab="att"' in html or 'href="attendance.html"' in html, True)
    chk("فيها اختيار القطاع وزرار هات الأفراد", 'id="asector"' in html and 'id="loadbtn"' in html, True)
finally:
    cleanup()

left = psql("SELECT count(*) FROM members WHERE sector='%s'" % SECTOR)
chk("التنضيف: مفيش أفراد اختبار فاضلين", left == "0", left)
leftm = psql("SELECT count(*) FROM lk_meeting WHERE name='%s'" % EVENT)
chk("التنضيف: مفيش اجتماعات اختبار فاضلة", leftm == "0", leftm)

ok = sum(1 for _, c, _ in R if c)
print("\n== %d/%d passed ==" % (ok, len(R)))
sys.exit(0 if ok == len(R) else 1)
