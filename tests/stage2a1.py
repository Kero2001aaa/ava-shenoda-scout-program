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

# 0. bootstrap
st, j, _ = req('GET', '/api/me', tok=ADMIN)
chk('admin session is live (GET /api/me 200)', st == 200 and isinstance(j, dict) and j.get('name'), '%s %s' % (st, str(j)[:100]))

# 1. add account
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'name': 'مراقب تجربة', 'user': U1, 'pass': PW, 'roleId': 'r1'}, tok=ADMIN)
A1 = (j or {}).get('account', {}).get('id', '') if isinstance(j, dict) else ''
chk('add account (valid) -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:140]))
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
lst = j.get('accounts', []) if isinstance(j, dict) else []
chk('new account appears in the accounts list', any(a.get('user') == U1 for a in lst), 'list=%d' % len(lst))
sqlchk('new account is a real row in users', "select username||'|'||role_id||'|'||active from users where username='%s'" % U1, U1 + '|r1|t')
sqlchk('account creation is in the audit log', "select count(*) from audit where what='إنشاء حساب' and target='%s'" % U1, '1')

# 2. bad add
for body, name, expect in [
    ({'op': 'add', 'name': 'مكرر', 'user': U1, 'pass': PW, 'roleId': 'r1'}, 'duplicate username', 'اسم المستخدم مستعمل'),
    ({'op': 'add', 'name': 'قصير', 'user': 's2sh' + SFX, 'pass': '123', 'roleId': 'r1'}, 'short password', 'كلمة سر'),
    ({'op': 'add', 'name': '', 'user': 's2nn' + SFX, 'pass': PW, 'roleId': 'r1'}, 'empty name', 'محتاج'),
    ({'op': 'add', 'name': 'دور وهمي', 'user': 's2br' + SFX, 'pass': PW, 'roleId': 'zzz'}, 'unknown role id', 'الدور مش موجود'),
    ({'op': 'add', 'name': 'بلا حقول'}, 'add with no fields', 'محتاج'),
]:
    st, j, _ = req('POST', '/api/accounts', body, tok=ADMIN)
    ok = st == 400 and isinstance(j, dict) and not j.get('ok') and expect in str(j.get('error', ''))
    chk('refused: %s (400)' % name, ok, '%s %s' % (st, str(j)[:130]))

# 3. login
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': PW})
T1 = tok_of(sc, j)
chk('login with the right password -> session', st == 200 and isinstance(j, dict) and j.get('ok') and bool(T1), '%s' % st)
st, j, _ = req('POST', '/api/login', {'user': U1, 'pass': 'wrongpass'})
chk('login with a wrong password -> 401', st == 401, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/login', {'user': 'nobody' + SFX, 'pass': 'x'})
chk('login for an unknown user -> 401', st == 401, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/logins', tok=ADMIN)
rows = j.get('rows', []) if isinstance(j, dict) else []
chk('the login log has rows', len(rows) > 0, 'rows=%d' % len(rows))
chk('the wrong-password attempt is in the login log', any(r.get('user') == U1 and str(r.get('result')) == 'wrong' for r in rows), str([r.get('result') for r in rows[:6]]))
chk('the good login is in the login log', any(r.get('user') == U1 and str(r.get('result')) == 'ok' for r in rows), '')

# 4. per-account override: full downgrade to view only
DOWN = {'view': 'view', 'edit': 'none', 'add': 'none', 'del': 'none', 'money': 'none', 'paid': 'none', 'export': 'none', 'accounts': 'none', 'nid': 'none', 'health': 'none'}
st, j, _ = req('POST', '/api/accounts', {'op': 'perms', 'id': A1, 'perms': DOWN}, tok=ADMIN)
chk('per-account override saved', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:100]))
st, j, _ = req('GET', '/api/members', tok=T1)
chk('downgraded session can still read members', st == 200, st)
st, j, _ = req('GET', '/api/accounts', tok=T1)
chk('downgraded session is refused the accounts screen (403)', st == 403, st)
st, j, _ = req('POST', '/api/member/add', {'name': 'x y'}, tok=T1)
chk('downgraded session is refused member add (403)', st == 403, st)
st, j, _ = req('GET', '/api/money', tok=T1)
chk('downgraded session is refused the money screen (403)', st == 403, st)

# 5. role change
st, j, _ = req('POST', '/api/accounts', {'op': 'role', 'id': A1, 'roleId': 'r3'}, tok=ADMIN)
chk('role change -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
sqlchk('role change is stored', "select role_id from users where username='%s'" % U1, 'r3')
sqlchk('role change is in the audit log', "select count(*) from audit where what='تغيير دور حساب' and target='%s' and after='r3'" % U1, '1')
st, j, _ = req('POST', '/api/accounts', {'op': 'role', 'id': A1, 'roleId': 'nope'}, tok=ADMIN)
chk('role change to an unknown role refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))


print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
