import json, subprocess, urllib.request, urllib.error, time, re, os, sys
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []
SQL = []

def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=20) as r:
            raw = r.read().decode()
            sc = r.headers.get('set-cookie') or ''
            try: j = json.loads(raw)
            except Exception: j = raw
            return r.status, j, sc
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or ''
    except Exception as e:
        return 0, str(e), ''

def chk(name, cond, detail=''):
    R.append((name, bool(cond), detail))
    print(('PASS  ' if cond else 'FAIL  ') + name + ('   [' + str(detail)[:200] + ']' if detail != '' else ''), flush=True)

def sqlchk(name, q, expect):
    SQL.append((name, q, str(expect)))

def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token', 'sid', 'session'):
            if j.get(k): return str(j[k])
    return ''

def run_sql():
    args = ['psql', TEST, '-At', '-F', '|']
    for _, q, _ in SQL: args += ['-c', q]
    r = subprocess.run(args, capture_output=True, text=True)
    out = [l for l in (r.stdout or '').split('\n')]
    # psql prints one result set per -c, blank line separated for aligned mode; with -At there is no separator, so run each separately but in one process
    return out

PART = sys.argv[1] if len(sys.argv)>1 else 'a'
SFX = str(int(time.time()))[-6:]
U1 = 's2adm' + SFX
PW = 'Test1234!'

# part A2: create its own account so sections 6-9 stand alone
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'name': 'مراقب تجربة ٢', 'user': U1, 'pass': PW, 'roleId': 'r1'}, tok=ADMIN)
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
A1 = next((a.get('id') for a in ((j or {}).get('accounts') or []) if a.get('user') == U1), '')
chk('part A2 account is created', bool(A1), A1)
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': PW})
T1 = tok_of(sc, j)
chk('part A2 account logs in', bool(T1), st)
# 6. stop account
st, j, _ = req('POST', '/api/accounts', {'op': 'active', 'id': A1, 'active': False}, tok=ADMIN)
chk('stop account -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), st)
st, j, _ = req('GET', '/api/members', tok=T1)
chk('stopped account session is cut (401)', st == 401, st)
st, j, _ = req('POST', '/api/login', {'user': U1, 'pass': PW})
chk('stopped account cannot log in', st in (401, 403), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/accounts', {'op': 'active', 'id': A1, 'active': True}, tok=ADMIN)
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': PW})
T1 = tok_of(sc, j) or T1
chk('resumed account can log in again', st == 200 and bool(T1), st)

# 7. temporary password
st, j, _ = req('POST', '/api/reset/code', {'id': A1}, tok=ADMIN)
CODE = (j or {}).get('code', '') if isinstance(j, dict) else ''
chk('temporary password code issued', st == 200 and bool(CODE), 'code len=%d' % len(CODE))
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': CODE})
TT = tok_of(sc, j)
chk('login with the temporary code -> temp session', st == 200 and isinstance(j, dict) and j.get('temp') is True and bool(TT), '%s' % st)
st, j, _ = req('POST', '/api/reset/use', {'next': 'NewPass1234!'}, tok=TT)
chk('set a new password with the temporary code', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:100]))
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': 'NewPass1234!'})
chk('new password works and is not temp', st == 200 and isinstance(j, dict) and j.get('temp') is False, st)
T1 = tok_of(sc, j) or T1
st, j, _ = req('POST', '/api/login', {'user': U1, 'pass': CODE})
chk('the same temporary code cannot be used twice', st == 401, '%s %s' % (st, str(j)[:90]))

if PART == 'a':
    json.dump({'SFX': SFX, 'U1': U1, 'A1': A1, 'T1': T1}, open('/tmp/s2state.json','w'))
    print('\nPART-A SUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
    for n, ok, d in R:
        if not ok: print('FAILED:', n, '|', d)
    sys.exit(0)

# 8. self password change
st, j, _ = req('POST', '/api/account/pass', {'old': 'nope', 'new': 'Another1234!'}, tok=T1)
chk('self password change with a wrong old password -> 401', st == 401, st)
st, j, _ = req('POST', '/api/account/pass', {'old': 'NewPass1234!', 'new': 'short'}, tok=T1)
chk('self password change to a short password refused (400)', st == 400, st)
st, j, _ = req('POST', '/api/account/pass', {'old': 'NewPass1234!', 'new': 'Another1234!'}, tok=T1)
chk('self password change with the right old password -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), st)
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': 'Another1234!'})
chk('changed password works', st == 200, st)
T1 = tok_of(sc, j) or T1

# 9. logout
st, j, _ = req('POST', '/api/logout', {}, tok=T1)
chk('logout -> ok', st == 200, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('GET', '/api/members', tok=T1)
chk('session is dead after logout (401)', st == 401, st)


print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)


print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
