import json, urllib.request, urllib.error, urllib.parse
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
            raw = r.read()
            try: j = json.loads(raw.decode())
            except Exception: j = raw[:120]
            return r.status, j, dict(r.headers)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: j = json.loads(raw.decode())
        except Exception: j = raw[:200]
        return e.code, j, dict(e.headers)
    except Exception as e:
        return 0, str(e), {}
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:130] + ']' if d != '' else ''), flush=True)

q = urllib.parse.urlencode({'who': 'كيرلس اشرف انيس', 'from': '2026-12-01', 'to': '2026-12-31', 'limit': '10'})
st, j, _ = req('GET', '/api/audit?' + q, tok=ADMIN)
rows = (j or {}).get('rows') or []
chk('the change log filters by person and date', st == 200 and len(rows) <= 10, '%s n=%d' % (st, len(rows)))
chk('the filter really narrows to that person', st == 200 and all(str(x.get('who') or '') == 'كيرلس اشرف انيس' for x in rows), set(str(x.get('who')) for x in rows[:3]))
q2 = urllib.parse.urlencode({'q': 'دفعة', 'limit': '10'})
st, j, _ = req('GET', '/api/audit?' + q2, tok=ADMIN)
rows2 = (j or {}).get('rows') or []
chk('the change log search works', st == 200 and len(rows2) > 0, '%s n=%d' % (st, len(rows2)))
q3 = urllib.parse.urlencode({'what': 'تسجيل دفعة', 'limit': '5'})
st, j, _ = req('GET', '/api/audit?' + q3, tok=ADMIN)
r3 = (j or {}).get('rows') or []
chk('the change log filters by action', st == 200 and all(str(x.get('what') or '') == 'تسجيل دفعة' for x in r3), '%s n=%d' % (st, len(r3)))
st, j, h = req('GET', '/api/export/members', tok=ADMIN)
chk('exporting the members list works', st == 200, '%s ct=%s cd=%s' % (st, str(h.get('content-type'))[:30], str(h.get('content-disposition'))[:40]))
st, j, h = req('GET', '/api/export/csv?t=members', tok=ADMIN)
chk('exporting a csv works', st == 200, '%s ct=%s' % (st, str(h.get('content-type'))[:40]))
st, j, h = req('GET', '/api/export/reference', tok=ADMIN)
chk('exporting the reference file works', st == 200, st)
st, j, h = req('GET', '/api/export/csv?t=payments', tok=ADMIN)
chk('exporting the payments csv works', st == 200, st)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
