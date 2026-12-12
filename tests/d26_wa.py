#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-26: مسار واتساب الوارد مقفول — مفيش توكن · توكن غلط · توقيع غلط · صح يعدي · الرفض ماغيّرش بيانات."""
import hashlib
import hmac
import json
import subprocess
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3999'
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
R = []


def post(path, body=b'', headers=None):
    rq = urllib.request.Request(BASE + path, data=body, method='POST')
    for k, v in (headers or {}).items():
        rq.add_header(k, v)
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


def set_settings(**kw):
    cur = sql("select coalesce(data::text,'{}') from public.settings where id=1")
    try:
        data = json.loads(cur) if cur else {}
    except Exception:
        data = {}
    data.update(kw)
    payload = json.dumps(data, ensure_ascii=False).replace("'", "''")
    sql("insert into public.settings (id, data) values (1, '%s'::jsonb) on conflict (id) do update set data = excluded.data" % payload)


before = (sql('select count(*) from public.members'), sql('select count(*) from public.audit'))
body = json.dumps({'entry': []}).encode()

# ١) مفيش توكن
set_settings(wa_token='', wa_secret='')
st, j = post('/api/wa/inbound?token=x', body, {'content-type': 'application/json'})
chk('بدون توكن مظبوط → ٤٠٣', st == 403, '%s %s' % (st, str(j)[:80]))

# ٢) توكن غلط
set_settings(wa_token='SECRET-TOKEN-123')
st, j = post('/api/wa/inbound?token=wrong', body, {'content-type': 'application/json'})
chk('توكن غلط → ٤٠٣', st == 403, '%s %s' % (st, str(j)[:80]))

# ٣) توكن صح من غير سر → يعدي
st, j = post('/api/wa/inbound?token=SECRET-TOKEN-123', body, {'content-type': 'application/json'})
chk('توكن صح من غير سر مسجل → يعدي', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:90]))

# ٤) سر مسجل + توقيع غلط
set_settings(wa_token='SECRET-TOKEN-123', wa_secret='APP-SECRET-456')
st, j = post('/api/wa/inbound?token=SECRET-TOKEN-123', body,
             {'content-type': 'application/json', 'x-hub-signature-256': 'sha256=deadbeef'})
chk('توقيع غلط → ٤٠٣', st == 403, '%s %s' % (st, str(j)[:80]))

# ٥) توقيع صح
sig = 'sha256=' + hmac.new(b'APP-SECRET-456', body, hashlib.sha256).hexdigest()
st, j = post('/api/wa/inbound?token=SECRET-TOKEN-123', body,
             {'content-type': 'application/json', 'x-hub-signature-256': sig})
chk('توكن وتوقيع صح → يعدي', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:90]))

# ٦) الرفض بيتسجل في التدقيق
n_rej = sql("select count(*) from public.audit where what like 'رفض واتساب%'")
chk('محاولات الرفض اتسجلت في التدقيق', int(n_rej) >= 3, n_rej)

# ٧) مفيش تغيير في البيانات
after = (sql('select count(*) from public.members'), sql('select count(*) from public.rel_payment'))
chk('مفيش تغيير في الأفراد ولا الدفعات', (before[0], '0') == (after[0], after[1]), '%s → %s' % (before, after))

# نرجّع الإعدادات زي ما كانت
set_settings(wa_token='', wa_secret='')

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
