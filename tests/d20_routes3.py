#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-20 (تكملة ٢): آخر المسارات — الوصول للزائر، والسلوك للأدمن، ومفيش تغيير حالة."""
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


before = (sql('select count(*) from public.members'), sql('select count(*) from public.audit'))

PATHS = ['/api/build', '/api/doc/export', '/api/doc/seed', '/api/migrate21', '/api/pass', '/api/setup', '/api/visit', '/api/wa/inbound']
for p in PATHS:
    st, j = req('GET', p)
    chk('%s مرفوض للزائر' % p, st in (401, 403), '%s %s' % (st, str(j)[:70]))

st, j = req('GET', '/api/build', tok=ADMIN)
chk('/api/build بيرجّع بيانات البناء للأدمن', st == 200 and isinstance(j, dict) and ('stamp' in j or 'commit' in j), str(list(j)[:6]) if isinstance(j, dict) else str(j)[:60])
st, j = req('GET', '/api/pass', tok=ADMIN)
chk('/api/pass بيرجّع قايمة للأدمن', st == 200 and isinstance(j, dict) and 'pass' in j, str(list(j)[:6]) if isinstance(j, dict) else str(j)[:60])

# مسارات مش متاحة في وضع الجداول: ٤٠٤ واضح مش ٥٠٠
for p in ['/api/doc/export', '/api/doc/seed', '/api/migrate21', '/api/setup', '/api/visit']:
    st, j = req('GET', p, tok=ADMIN)
    chk('%s مش متاح في وضع الجداول (٤٠٤)' % p, st == 404, '%s %s' % (st, str(j)[:70]))

# D-26: المسار مقفول — من غير توكن مظبوط بيرجع ٤٠٣ دايمًا (التفاصيل في tests/d26_wa.py)
st, j = req('POST', '/api/wa/inbound', {'entry': []})
chk('wa/inbound مقفول من غير توكن (٤٠٣)', st == 403, '%s %s' % (st, str(j)[:90]))
st, j = req('POST', '/api/wa/inbound', {'entry': []}, tok=ADMIN)
chk('wa/inbound مقفول حتى مع جلسة أدمن', st == 403, '%s %s' % (st, str(j)[:90]))

after = (sql('select count(*) from public.members'), sql('select count(*) from public.audit'))
chk('مفيش تغيير في الأفراد', before[0] == after[0], '%s → %s' % (before[0], after[0]))
# D-26: محاولات واتساب المرفوضة بتتسجل في التدقيق، فسطور التدقيق ممكن تزيد بسببها بس
extra_audit = sql("select count(*) from public.audit where id > (select coalesce(max(id),0) from public.audit) - (%d - %d) and what not like 'رفض واتساب%%'" % (int(after[1]), int(before[1]))) if int(after[1]) > int(before[1]) else '0'
chk('الزيادة في التدقيق كلها سطور رفض واتساب', extra_audit == '0', 'سطور تانية: %s' % extra_audit)

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
