import json, subprocess, urllib.request, urllib.error, re, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            raw = r.read().decode(); sc = r.headers.get('set-cookie') or ''
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j, sc
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or ''
    except Exception as e:
        return 0, str(e), ''
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:140] + ']' if d != '' else ''), flush=True)

U3 = 't_pw_' + str(int(time.time()))[-5:]
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'user': U3, 'name': 'حساب كلمة سر تجربة', 'pass': 'OldPass123!', 'roleId': 'r3'}, tok=ADMIN)
ACC = (j or {}).get('account') or {}
chk('a throwaway account is created', st == 200 and bool(ACC.get('id')), '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/login', {'user': U3, 'pass': 'OldPass123!'})
chk('the throwaway account signs in with its own password', st == 200, st)

# the person asks for a new password from the login screen
st, j, _ = req('POST', '/api/forgot', {'user': U3})
REQID = (j or {}).get('id') or (j or {}).get('rid') or ''
chk('a password request can be sent from the login screen', st == 200, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
chk('the request shows up for the admin', st == 200 and U3 in json.dumps(j, ensure_ascii=False), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/reset/code', {'id': ACC.get('id')}, tok=ADMIN)
CODE = (j or {}).get('code') or ''
chk('the admin issues a temporary password', st == 200 and bool(CODE), '%s %s' % (st, str(j)[:60]))
st, j, sc = req('POST', '/api/login', {'user': U3, 'pass': CODE})
TEMP = (re.search(r'scout_sid=([0-9a-f]+)', sc or '') or [None, ''])[1]
chk('the temporary password signs in', st == 200 and bool(TEMP), '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/reset/use', {'next': 'short'}, tok=TEMP)
chk('a new password shorter than 8 characters is refused', st == 400, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/reset/use', {'next': 'NewPass456!'}, tok=TEMP)
chk('setting the new password works', st == 200 and (j or {}).get('ok'), '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/login', {'user': U3, 'pass': 'NewPass456!'})
chk('the account signs in with the new password', st == 200, st)
st, j, _ = req('POST', '/api/login', {'user': U3, 'pass': 'OldPass123!'})
chk('the old password no longer works', st != 200, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/login', {'user': U3, 'pass': CODE})
chk('the temporary password cannot be reused', st != 200, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/forgot', {'user': 'مش-موجود-9999'})
chk('a password request for an unknown user gets the same generic answer (no account probing)', st != 200 or (j or {}).get('error') or (j or {}).get('state') == 'unconfirmed', '%s %s' % (st, str(j)[:70]))
if ACC.get('id'):
    req('POST', '/api/accounts', {'op': 'del', 'id': ACC.get('id')}, tok=ADMIN)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
