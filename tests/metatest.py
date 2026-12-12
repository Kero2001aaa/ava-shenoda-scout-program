import json, subprocess, urllib.request, urllib.error, time, os, re

TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()

def sql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip(), (r.stderr or '').strip()

def req(m, p, b=None, tok=None, cookie=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    if cookie: rq.add_header('cookie', cookie)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j, r.headers.get('set-cookie') or ''
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or ''
    except Exception as e:
        return 0, str(e), ''

def chk(n, c, d=''):
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:200] + ']' if d != '' else ''), flush=True)

MKEYS = "k IN ('logins','audit_log','visits') OR k LIKE 'auth:reset:%' OR k LIKE 'forgot:try:%'"
sql("DELETE FROM kv")
sql("DELETE FROM meta WHERE " + MKEYS)
kv0, _ = sql("SELECT count(*) FROM kv")
m0, _ = sql("SELECT count(*) FROM meta WHERE " + MKEYS)
chk('kv and meta start empty for these keys', kv0 == '0' and m0 == '0', 'kv=%s meta=%s' % (kv0, m0))

# 1) a failed login must write a login-log row into meta, not kv
st, j, _ = req('POST', '/api/login', {'user': 'kero', 'pass': 'wrong-pass-xyz-1'})
chk('wrong password is refused', st == 401, '%s %s' % (st, str(j)[:90]))
lg, _ = sql("SELECT length(v) FROM meta WHERE k='logins'")
chk('the login log landed in the meta table', bool(lg) and int(lg or 0) > 2, 'logins bytes=%s' % lg)
kv1, _ = sql("SELECT count(*) FROM kv")
chk('kv is still empty after the login attempt', kv1 == '0', kv1)

# 2) ask for a temporary password on a synthetic request
SFX = str(int(time.time()))[-6:]
RID = 'pr-' + SFX
sql("INSERT INTO pass_requests (id, username, name, sector, stage, ts, done, confirmed, matched, by_nid) VALUES ('%s','kero','كيرلس اشرف انيس','','', now(), false, false, 0, false)" % RID)
st, j, _ = req('POST', '/api/reset/code', {'rid': RID}, tok=ADMIN)
CODE = (j or {}).get('code', '') if isinstance(j, dict) else ''
chk('a temporary password was issued', st == 200 and bool(CODE), '%s %s' % (st, str(j)[:120]))
ck, _ = sql("SELECT count(*) FROM meta WHERE k LIKE 'auth:reset:code:%'")
ak, _ = sql("SELECT count(*) FROM meta WHERE k LIKE 'auth:reset:acc:%'")
chk('the reset code key is in meta', ck == '1', 'code keys=' + ck)
chk('the account reset key is in meta', ak == '1', 'acc keys=' + ak)
kv2, _ = sql("SELECT count(*) FROM kv")
chk('kv is still empty after issuing the temporary password', kv2 == '0', kv2)

# 3) use the temporary password, then set a new one
st, j, sc = req('POST', '/api/login', {'user': 'kero', 'pass': CODE})
m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
SID = m.group(1) if m else ''
chk('login with the temporary password works', st == 200 and bool(SID), '%s %s' % (st, str(j)[:120]))
st, j, _ = req('POST', '/api/reset/use', {'next': 'TestPass123!'}, tok=SID)
chk('setting a new password with it works', st == 200, '%s %s' % (st, str(j)[:120]))
ck2, _ = sql("SELECT count(*) FROM meta WHERE k LIKE 'auth:reset:%'")
chk('the reset keys are gone after use', ck2 == '0', 'left=' + ck2)
nlog, _ = sql("SELECT count(*) FROM json_array_elements((SELECT v::json FROM meta WHERE k='logins'))")
chk('the login log has both attempts', int(nlog or 0) >= 2, 'rows=' + nlog)
kv3, _ = sql("SELECT count(*) FROM kv")
chk('kv stayed at zero rows through the whole flow', kv3 == '0', kv3)

keys, _ = sql("SELECT coalesce(string_agg(k, ', '), '(none)') FROM meta WHERE " + MKEYS)
print('META_KEYS=' + keys[:300], flush=True)
print('KV_AFTER=' + kv3, flush=True)
