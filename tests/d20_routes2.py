#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-20 (تكملة): المسارات الحسّاسة والتشغيلية اللي كانت من غير اختبار — الوصول والرفض وعدم تغيير الحالة."""
import json
import subprocess
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
R = []


def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d:
        rq.add_header('content-type', 'application/json')
    if tok:
        rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            raw = r.read().decode()
            try:
                return r.status, json.loads(raw)
            except Exception:
                return r.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw[:200]


def chk(n, c, d=''):
    R.append((n, bool(c), d))
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)


def sql(q):
    r = subprocess.run(['psql', URI, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip()


before = (sql('select count(*) from public.members'), sql('select count(*) from public.rel_payment'))

# مسارات محتاجة تسجيل دخول: الزائر مرفوض
for path in ['/api/alarms', '/api/approvers', '/api/graph', '/api/subs', '/api/years/plan', '/api/export/doc', '/api/selftest']:
    st, j = req('GET', path)
    chk('%s مرفوض للزائر' % path, st in (401, 403), st)

# مسارات عامة: الزائر مسموح
for path in ['/api/sectors-public', '/api/first-run', '/api/verify/status', '/api/health']:
    st, j = req('GET', path)
    chk('%s متاح للزائر' % path, st == 200, st)

# نفس المسارات للأدمن
for path, key in [('/api/alarms', 'alarms'), ('/api/approvers', 'accounts'), ('/api/graph', 'nodes'),
                  ('/api/subs', 'subs'), ('/api/years/plan', 'plan')]:
    st, j = req('GET', path, tok=ADMIN)
    ok = st == 200 and isinstance(j, dict) and key in j
    chk('%s بيرجّع %s للأدمن' % (path, key), ok, '%s keys=%s' % (st, list(j)[:6] if isinstance(j, dict) else str(j)[:60]))

st, j = req('GET', '/api/family', tok=ADMIN)
chk('/api/family من غير رقم فرد مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:90]))
st, j = req('GET', '/api/family?id=57', tok=ADMIN)
chk('/api/family برقم فرد بيفتح', st == 200, st)

st, j = req('GET', '/api/export/doc', tok=ADMIN)
chk('تصدير المستند بيرجّع مستند فيه أفراد', st == 200 and isinstance(j, dict) and (j.get('members') or []), '%s members=%s' % (st, len((j or {}).get('members') or []) if isinstance(j, dict) else 0))

after = (sql('select count(*) from public.members'), sql('select count(*) from public.rel_payment'))
chk('القراءة ماغيّرتش البيانات', before == after, '%s → %s' % (before, after))

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
