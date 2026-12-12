import json, subprocess, urllib.request, urllib.error, urllib.parse, os

TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []


def sql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip(), (r.stderr or '').strip()


def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d:
        rq.add_header('content-type', 'application/json')
    if tok:
        rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            raw = r.read().decode()
            try:
                j = json.loads(raw)
            except Exception:
                j = raw
            return r.status, j, ''
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            j = json.loads(raw)
        except Exception:
            j = raw
        return e.code, j, ''
    except Exception as e:
        return 0, {}, str(e)


def chk(name, cond, detail=''):
    R.append((name, bool(cond), detail))


FINGER = ("select count(*) || '|' || coalesce(md5(string_agg(id::text||'~'||coalesce(name,'')||'~'||"
          "coalesce(phone1,'')||'~'||coalesce(stage,''), ',' order by id)), '-') from public.members")

fp0, _ = sql(FINGER)

# ١) مرحلة صحيحة بدون همزة (زي ما هي في البيانات) — لازم تتقبل
st, j, _ = req('POST', '/api/member/add', {'name': 'تطبيع نص ١', 'sector': 'كشافة',
                                          'stage': 'أولى اعدادي', 'birth': '2012-01-01'}, tok=ADMIN)
ID1 = (j or {}).get('id') if isinstance(j, dict) else None
chk('إضافة بمرحلة «أولى اعدادي» بدون همزة تتقبل', st == 200 and bool(ID1), '%s %s' % (st, str(j)[:90]))

# ٢) نفس المرحلة بالهمزة — لازم تتقبل كمان
st, j, _ = req('POST', '/api/member/add', {'name': 'تطبيع نص ٢', 'sector': 'كشافة',
                                          'stage': 'أولى إعدادي', 'birth': '2012-01-01'}, tok=ADMIN)
ID2 = (j or {}).get('id') if isinstance(j, dict) else None
chk('إضافة بمرحلة «أولى إعدادي» بالهمزة تتقبل', st == 200 and bool(ID2), '%s %s' % (st, str(j)[:90]))

# ٣) مرحلة مش من القطاع — ترفض ومفيش صف جديد
n_before, _ = sql("select count(*) from public.members")
st, j, _ = req('POST', '/api/member/add', {'name': 'تطبيع نص ٣', 'sector': 'كشافة',
                                          'stage': 'خامسة ابتدائي'}, tok=ADMIN)
n_after, _ = sql("select count(*) from public.members")
chk('مرحلة مش من القطاع تترفض 400', st == 400 and isinstance(j, dict) and 'stage' in (j.get('errors') or {}),
    '%s %s' % (st, str(j)[:110]))
chk('الرفض مش بيعمل صف جديد', n_before == n_after, '%s -> %s' % (n_before, n_after))

# ٤) تاريخ ميلاد غلط — يرفض ومفيش صف جديد
st, j, _ = req('POST', '/api/member/add', {'name': 'تطبيع نص ٤', 'sector': 'كشافة',
                                          'stage': 'أولى اعدادي', 'birth': '2012-13-45'}, tok=ADMIN)
n_after2, _ = sql("select count(*) from public.members")
chk('تاريخ ميلاد غلط يترفض 400', st == 400 and isinstance(j, dict) and 'birth' in (j.get('errors') or {}),
    '%s %s' % (st, str(j)[:110]))
chk('رفض تاريخ الميلاد مش بيعمل صف جديد', n_after == n_after2, '%s -> %s' % (n_after, n_after2))

# ٥) الفرد المضاف بالمرحلة بدون همزة بيظهر في القايمة بالبحث
st, j, _ = req('GET', '/api/members?q=%s&all=1&limit=50' % urllib.parse.quote('تطبيع نص ١'), tok=ADMIN)
rows = (j or {}).get('rows') or [] if isinstance(j, dict) else []
chk('الفرد المضاف بيظهر في القايمة', st == 200 and any(str(r.get('id')) == str(ID1) for r in rows),
    '%s rows=%s' % (st, len(rows)))

# ٦) تنظيف: حذف الفردين اللي اتضافوا
for mid in [ID1, ID2]:
    if mid:
        req('POST', '/api/member/del', {'id': int(mid)}, tok=ADMIN)
left, _ = sql("select count(*) from public.members where name like 'تطبيع نص%' and coalesce(status,'') <> 'محذوف'")
chk('مفيش فرد تجربة فاضل نشط بعد التنظيف', left == '0', 'نشط=%s' % left)

P = sum(1 for _, ok, _ in R if ok)
F = len(R) - P
for name, ok, detail in R:
    print(('PASS  ' if ok else 'FAIL  ') + name + ('   [' + str(detail) + ']' if detail else ''))
print('SUMMARY pass=%d fail=%d' % (P, F))
