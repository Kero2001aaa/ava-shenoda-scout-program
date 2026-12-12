"""ثوابت دفتر الخزنة (المرحلة ٥) — كل ثابت بيتأكد من الكود مش من تنضيف بيانات.

١) إلغاء دفعة بيعمل قيد عكسي في نفس المعاملة، فمفيش دفعة ملغية تفضل مقيدة.
٢) أي قيد بيتسجل بإيصال بيتربط بدفعته وقت الكتابة، فمفيش قيد يتيم يتولد من المسار ده.
٣) الخزنة مبتجمعش داخل وخارج في رقم واحد، وكل دفتر بيتطابق مع مدفوعاته.
"""
import json, os, subprocess, urllib.request, urllib.error

BASE = os.environ.get("BASE", "http://127.0.0.1:3999")
TOK = open("/tmp/tok_test.txt").read().strip()
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
MEMBER = int(os.environ.get("MEMBER", "35"))
AMOUNT = 50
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

def check(name, cond, detail=""):
    global P, F
    if cond: P += 1
    else: F += 1
    print(("PASS " if cond else "FAIL ") + name + (("  [" + str(detail) + "]") if detail else ""))

money_hash = lambda: sql("select md5(string_agg(id||':'||coalesce(paid::text,'')||':'||coalesce(p1::text,'')||':'||coalesce(p2::text,'')||':'||coalesce(p3::text,''),',' order by id)) from members")

