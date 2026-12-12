import json, subprocess, urllib.request, urllib.error, re, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []; SQL = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=20) as r:
            raw = r.read().decode(); sc = r.headers.get('set-cookie') or ''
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
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:170] + ']' if d != '' else ''), flush=True)
def sqlchk(n, q, e): SQL.append((n, q, str(e)))
def flush_sql():
    args = ['psql', TEST, '-At']
    for _, q, _ in SQL: args += ['-c', q]
    r = subprocess.run(args, capture_output=True, text=True)
    lines = (r.stdout or '').split('\n')
    if (r.stderr or '').strip(): print('psql err:', r.stderr.strip()[:200])
    for i, (n, q, e) in enumerate(SQL):
        got = (lines[i] if i < len(lines) else '<missing>').strip()
        chk(n, got == e, 'got %s want %s' % (got[:60], e[:40]))
def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token','sid','session'):
            if j.get(k): return str(j[k])
    return ''
SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
SU = 's2d' + SFX
N1 = '3' + '100504' + '01' + SER + '5'
st, j, _ = req('POST', '/api/signup', {'name': 'توقيع تجربة', 'nid': N1, 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': SU})
chk('signup accepted -> pending', st == 200 and isinstance(j, dict) and j.get('ok'), '%s' % st)
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
pend = j.get('pending', []) if isinstance(j, dict) else []
hit = [p for p in pend if p.get('user') == SU]
SID = hit[0].get('id', '') if hit else ''
chk('the pending signup shows in the approvals card for an admin', bool(hit), 'pending=%d' % len(pend))
st, j, _ = req('POST', '/api/login', {'user': SU, 'pass': 'x'})
chk('pending account login says it is waiting for approval', st in (401,403) and 'مستني' in str(j.get('error','')), '%s %s' % (st, str(j)[:120]))
st, j, _ = req('POST', '/api/approvals', {'op': 'approve', 'id': SID}, tok=ADMIN)
chk('approve from the approvals card', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/reset/code', {'id': SID}, tok=ADMIN)
C2 = (j or {}).get('code','') if isinstance(j, dict) else ''
st, j, sc = req('POST', '/api/login', {'user': SU, 'pass': C2})
chk('approved account logs in with a temporary password', st == 200 and isinstance(j, dict) and j.get('temp') is True, st)
st, j, _ = req('POST', '/api/approvals', {'op': 'approve', 'id': SID}, tok=ADMIN)
chk('approving the same request twice is refused (400)', st == 400, '%s %s' % (st, str(j)[:90]))
# reject path
SU2 = 's2e' + SFX
N2 = '3' + '110609' + '02' + SER + '5'
req('POST', '/api/signup', {'name': 'رفض تجربة', 'nid': N2, 'phone': '01098765432', 'birth': '2011-06-09', 'sector': 'أشبال', 'stage': 'خامسة ابتدائي', 'user': SU2})
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
pend = j.get('pending', []) if isinstance(j, dict) else []
hit = [p for p in pend if p.get('user') == SU2]
RID = hit[0].get('id','') if hit else ''
st, j, _ = req('POST', '/api/approvals', {'op': 'reject', 'id': RID}, tok=ADMIN)
chk('reject from the approvals card', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/login', {'user': SU2, 'pass': 'x'})
chk('rejected account cannot log in', st in (401,403), '%s %s' % (st, str(j)[:90]))
# delete audit target
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'name': 'حذف تجربة', 'user': 's2x' + SFX, 'pass': 'Test1234!', 'roleId': 'r3'}, tok=ADMIN)
XID = (j or {}).get('account', {}).get('id','') if isinstance(j, dict) else ''
st, j, _ = req('POST', '/api/accounts', {'op': 'del', 'id': XID}, tok=ADMIN)
chk('delete account -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), st)
sqlchk('the delete audit row names the deleted account', "select target from audit where what='حذف حساب' and before='%s'" % XID, 's2x' + SFX)
sqlchk('the deleted account has no users row', "select count(*) from users where id='%s'" % XID, '0')
flush_sql()
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
