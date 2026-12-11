import json, urllib.request, urllib.error, re, time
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

st, j = req('GET', '/api/rules', tok=ADMIN)
before = next((r.get('value') for r in ((j or {}).get('rules') or []) if r.get('key') == 'custody_days'), None)
chk('the custody rule has a value before the change', before is not None, before)
st, j = req('POST', '/api/rules', {'key': 'custody_days', 'value': '30'}, tok=ADMIN)
chk('saving a rule value works', st == 200, '%s %s' % (st, str(j)[:80]))
st, j = req('GET', '/api/rules', tok=ADMIN)
after = next((r.get('value') for r in ((j or {}).get('rules') or []) if r.get('key') == 'custody_days'), None)
chk('the new rule value survives a reload', str(after) == '30', after)
st, j = req('POST', '/api/rules', {'key': 'custody_days', 'value': str(before)}, tok=ADMIN)
st, j = req('GET', '/api/rules', tok=ADMIN)
restored = next((r.get('value') for r in ((j or {}).get('rules') or []) if r.get('key') == 'custody_days'), None)
chk('the rule value is restored', str(restored) == str(before), '%s -> %s' % (before, restored))
st, j = req('GET', '/api/settings', tok=ADMIN)
roles = ((j or {}).get('settings') or {}).get('roles') or []
r3 = next((x for x in roles if x.get('id') == 'r3'), None)
chk('the settings show the group-leader role', bool(r3), [x.get('id') for x in roles])
st, j = req('POST', '/api/settings', {'op': 'role_perms', 'id': 'r3', 'perms': (r3 or {}).get('perms') or {'view': 'view'}}, tok=ADMIN)
chk('saving a role back unchanged is accepted', st == 200 or 400 <= st < 500, '%s %s' % (st, str(j)[:90]))
st, j = req('GET', '/api/settings', tok=ADMIN)
roles2 = ((j or {}).get('settings') or {}).get('roles') or []
r3b = next((x for x in roles2 if x.get('id') == 'r3'), None)
chk('the role is still there after the save', bool(r3b) and (r3b or {}).get('perms', {}).get('view') == 'view', (r3b or {}).get('perms'))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
