import json, urllib.request, urllib.error
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=45) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:150]
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:250]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:130] + ']' if d != '' else ''), flush=True)

st, j = req('GET', '/api/settings', tok=ADMIN)
before = ((j or {}).get('settings') or {}).get('subPrice')
chk('the subscription price has a value before the change', before is not None, before)
st, j = req('POST', '/api/settings', {'op': 'subPrice', 'value': '123'}, tok=ADMIN)
chk('changing the subscription price works', st == 200 and (j or {}).get('ok'), '%s %s' % (st, str(j)[:70]))
st, j = req('GET', '/api/settings', tok=ADMIN)
now = ((j or {}).get('settings') or {}).get('subPrice')
chk('the new price survives a reload', str(now) == '123', now)
log = ((j or {}).get('settings') or {}).get('subLog') or []
chk('the price change is written in the change log', any(str(x.get('to')) == '123' for x in log), len(log))
st, j = req('POST', '/api/settings', {'op': 'subPrice', 'value': '-1'}, tok=ADMIN)
chk('a negative price is refused', st == 400, '%s %s' % (st, str(j)[:70]))
st, j = req('POST', '/api/settings', {'op': 'set', 'patch': {'perms': {'أدمن': {'accounts': 'edit'}}}}, tok=ADMIN)
chk('saving the permissions map is accepted for the admin', st == 200 and (j or {}).get('ok'), '%s %s' % (st, str(j)[:70]))
st, j = req('POST', '/api/settings', {'op': 'subPrice', 'value': str(before)}, tok=ADMIN)
st, j = req('GET', '/api/settings', tok=ADMIN)
back = ((j or {}).get('settings') or {}).get('subPrice')
chk('the subscription price is restored', str(back) == str(before), '%s -> %s' % (before, back))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
