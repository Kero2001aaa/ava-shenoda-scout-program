import json, subprocess, time, urllib.request, urllib.error
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
def sql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip()
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
            return r.status, (r.read().decode() or ''), (r.headers.get('set-cookie') or '')
    except urllib.error.HTTPError as e:
        return e.code, (e.read().decode() or ''), (e.headers.get('set-cookie') or '')
    except Exception as e:
        return 0, str(e), ''
def chk(n, c, d=''):
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:160] + ']' if d != '' else ''), flush=True)

sql("DELETE FROM meta WHERE k LIKE 'auth:reset:%'")
RID = 'pr-temp-' + str(int(time.time()))
sql("INSERT INTO pass_requests (id, username, name, sector, stage, ts, done, confirmed, matched, by_nid) VALUES ('%s','kero','x','','', now(), false, false, 0, false)" % RID)
st, body, _ = req('POST', '/api/reset/code', {'rid': RID}, tok=ADMIN)
try: CODE = (json.loads(body) or {}).get('code', '')
except Exception: CODE = ''
chk('temporary code issued', st == 200 and bool(CODE), '%s %s' % (st, body[:80]))
keys0 = sql("SELECT count(*) FROM meta WHERE k LIKE 'auth:reset:%'")
chk('two reset keys exist before use', keys0 == '2', 'keys=' + keys0)

st, body, sc = req('POST', '/api/login', {'user': 'kero', 'pass': CODE})
sid = ''
import re
m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
if m: sid = m.group(1)
chk('first use of the code works', st == 200 and bool(sid), '%s %s' % (st, body[:100]))

used1 = sql("SELECT count(*) FROM meta WHERE k LIKE 'auth:reset:acc:%' AND v LIKE '%\"used\"%'")
chk('the code is marked as used after the first successful login', used1 == '1', 'used=' + used1)

st, body, _ = req('POST', '/api/login', {'user': 'kero', 'pass': CODE})
chk('the same code is rejected on a second use', st == 401, '%s %s' % (st, body[:100]))

st, body, _ = req('POST', '/api/reset/use', {'next': 'TestPass123!'}, tok=sid)
chk('the temporary session can still set a new password', st == 200, '%s %s' % (st, body[:100]))

st, body, _ = req('POST', '/api/login', {'user': 'kero', 'pass': 'TestPass123!'})
chk('the new password works', st == 200, '%s %s' % (st, body[:100]))
