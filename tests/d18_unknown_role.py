#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-18: حساب بدور مش موجود = صفر صلاحيات عند القراءة، وأي كتابة بدور مش موجود تترفض ٤٠٠."""
import json
import re
import subprocess
import time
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
        with urllib.request.urlopen(rq, timeout=25) as r:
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


SFX = str(int(time.time()))[-6:]
U = 's2zz' + SFX
st, j = req('POST', '/api/accounts', {'op': 'add', 'user': U, 'name': 'حساب دور مجهول',
                                     'pass': 'Test1234!', 'roleId': 'r1'}, tok=ADMIN)
acc = (j or {}).get('account') or {}
A = acc.get('id') or ''
chk('حساب الاختبار اتعمل بدور سليم', st == 200 and bool(A), '%s %s' % (st, str(j)[:100]))

# نخلي الدور مش موجود مباشرة في القاعدة
sql("update public.users set role_id = 'zzz' where id = '%s'" % A)
chk('الدور بقى مش موجود في القاعدة', sql("select role_id from public.users where id='%s'" % A) == 'zzz')

rq = urllib.request.Request(BASE + '/api/login', data=json.dumps({'user': U, 'pass': 'Test1234!'}).encode(), method='POST')
rq.add_header('content-type', 'application/json')
with urllib.request.urlopen(rq, timeout=25) as r:
    st = r.status
    j = json.loads(r.read().decode())
    ck = r.headers.get('set-cookie') or ''
chk('صاحب الدور المجهول يقدر يسجل دخول', st == 200, '%s %s' % (st, str(j)[:100]))
m = re.search(r'scout_sid=([0-9a-f]+)', ck)
T = m.group(1) if m else ''
chk('الجلسة اتعملت', bool(T), ck[:80])

if T:
    st, j = req('GET', '/api/members', tok=T)
    rows = (j or {}).get('members') if isinstance(j, dict) else None
    chk('مش شايف قايمة الأفراد', st == 403 or (isinstance(j, dict) and not rows), '%s rows=%s' % (st, len(rows) if rows else 0))
    st, j = req('GET', '/api/summary', tok=T)
    chk('مش شايف الملخص', st == 403, st)
    st, j = req('POST', '/api/pay2', {'key': 'كشافة|353', 'amount': 10, 'way': 'Cash'}, tok=T)
    chk('مش قادر يسجل دفعة', st in (401, 403), st)
    st, j = req('POST', '/api/member/edit', {'id': 57, 'patch': {'notes': 'x'}}, tok=T)
    chk('مش قادر يعدل فرد', st in (401, 403), st)

# وأي كتابة بدور مش موجود تترفض ٤٠٠ (حتى من الأدمن)
st, j = req('POST', '/api/accounts', {'op': 'role', 'id': A, 'roleId': 'zzz'}, tok=ADMIN)
chk('تعيين دور مش موجود مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:100]))
chk('الدور فضل زي ما هو', sql("select role_id from public.users where id='%s'" % A) == 'zzz')

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
