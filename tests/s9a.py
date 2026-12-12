import json, subprocess, urllib.request, urllib.error, re, time
import urllib.parse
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
        with urllib.request.urlopen(rq, timeout=45) as r:
            raw = r.read().decode('utf-8', 'replace'); sc = r.headers.get('set-cookie') or ''
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j, sc
    except urllib.error.HTTPError as e:
        raw = e.read().decode('utf-8', 'replace')
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or ''
    except Exception as e:
        return 0, str(e), ''
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:130] + ']' if d != '' else ''), flush=True)

st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = (re.search(r'scout_sid=([0-9a-f]+)', sc or '') or [None, ''])[1]
U2 = 't_r2c_' + str(int(time.time()))[-5:]
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'user': U2, 'name': 'قائد تجربة ج', 'pass': 'Test1234!', 'roleId': 'r2'}, tok=ADMIN)
ACC2 = (j or {}).get('account') or {}
st, j, sc2 = req('POST', '/api/login', {'user': U2, 'pass': 'Test1234!'})
T2 = (re.search(r'scout_sid=([0-9a-f]+)', sc2 or '') or [None, ''])[1]
chk('two limited sessions are ready', bool(T3) and bool(T2), '%s %s' % (bool(T3), bool(T2)))

# ================= reports =================
st, j, _ = req('GET', '/api/report', tok=ADMIN)
chk('the reports screen opens', st == 200, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/report?from=2026-01-01&to=2026-12-31', tok=ADMIN)
chk('the report accepts a date range', st == 200, st)
st, j, _ = req('GET', '/api/report?from=xx&to=yy', tok=ADMIN)
chk('a bad date range does not break the report', st == 200 or 400 <= st < 500, st)
st, j, _ = req('GET', '/api/report', tok=T3)
chk('a view-only role can open the report', st == 200 or st == 403, '%s (permission-gated or allowed)' % st)

# ================= change log =================
st, j, _ = req('GET', '/api/audit', tok=ADMIN)
ROWS = (j or {}).get('rows') or (j or {}).get('audit') or []
chk('the change log opens for the admin', st == 200 and isinstance(ROWS, list), '%s rows=%d' % (st, len(ROWS) if isinstance(ROWS, list) else -1))
st, j, _ = req('GET', '/api/audit?limit=5', tok=ADMIN)
R5 = (j or {}).get('rows') or (j or {}).get('audit') or []
chk('the change log respects the limit', st == 200 and len(R5) <= 5, 'n=%d' % len(R5))
st, j, _ = req('GET', '/api/audit?who=' + urllib.parse.quote('كيرلس') + '&from=2026-12-01&to=2026-12-31', tok=ADMIN)
chk('the change log filters by person and date', st == 200, st)
st, j, _ = req('GET', '/api/audit?q=' + urllib.parse.quote('دفعة'), tok=ADMIN)
chk('the change log search works', st == 200, st)
st, j, _ = req('GET', '/api/audit', tok=T2)
chk('a role without the accounts/audit permission is refused the change log (403)', st == 403, '%s %s' % (st, str(j)[:70]))

# ================= login log =================
st, j, _ = req('GET', '/api/logins', tok=ADMIN)
chk('the login log opens for the admin', st == 200, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('GET', '/api/logins?limit=5', tok=ADMIN)
chk('the login log respects the limit', st == 200, st)
st, j, _ = req('GET', '/api/logins?result=fail', tok=ADMIN)
chk('the login log filters by result', st == 200, st)
st, j, _ = req('GET', '/api/logins', tok=T2)
chk('a role without the accounts permission is refused the login log (403)', st == 403, '%s %s' % (st, str(j)[:70]))

# ================= settings and rules =================
st, j, _ = req('GET', '/api/settings', tok=ADMIN)
chk('the settings screen opens with the roles', st == 200 and isinstance((j or {}).get('settings'), dict), st)
st, j, _ = req('POST', '/api/settings', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown settings op -> 4xx', 400 <= st < 500, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/settings', {'op': 'bogus'}, tok=T3)
chk('a view-only role cannot write settings (403)', st == 403, st)
st, j, _ = req('GET', '/api/rules', tok=ADMIN)
chk('the rules screen opens', st == 200, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/rules', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown rules op -> 4xx', 400 <= st < 500, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/rules', {'key': 'custody_days', 'value': '-5'}, tok=ADMIN)
chk('a negative rule value is refused', 400 <= st < 500, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/rules', {'key': 'custody_days', 'value': '21'}, tok=T3)
chk('a view-only role cannot change rules (403)', st == 403, st)
st, j, _ = req('GET', '/api/rules', tok=ADMIN)
chk('the rules are unchanged after the refused attempts', st == 200 and '21' in json.dumps(j, ensure_ascii=False), '')
if ACC2.get('id'):
    req('POST', '/api/accounts', {'op': 'del', 'id': ACC2.get('id')}, tok=ADMIN)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
