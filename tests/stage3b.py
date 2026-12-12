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
def sqlchk(n, q, e):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    got = (r.stdout or '').strip().split('\n')[0].strip()
    if (r.stderr or '').strip(): print('psql err:', r.stderr.strip()[:160])
    chk(n, got == str(e), 'got %s want %s' % (got[:50], str(e)[:40]))

def flush_sql():
    args = ['psql', TEST, '-At']
    for _, q, _ in SQL: args += ['-c', q]
    r = subprocess.run(args, capture_output=True, text=True)
    lines = (r.stdout or '').split('\n')
    if (r.stderr or '').strip(): print('psql err:', r.stderr.strip()[:200])
    for i, (n, q, e) in enumerate(SQL):
        got = (lines[i] if i < len(lines) else '<missing>').strip()
        chk(n, got == e, 'got %s want %s' % (got[:60], e[:40]))
SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
import random as _r3
NAME = _r3.choice(['سلمى','نور','مريم','يوسف','كيرلس','مينا','حنا','مارك']) + ' فحص'
NID = '3' + '120202' + '03' + SER + '5'
M = {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-02-02', 'phone1': '010' + ''.join(str(_r3.randint(0,9)) for _ in range(8)), 'nid': NID}
st, j, _ = req('POST', '/api/member/add', dict(M, req=-500), tok=ADMIN)
chk('negative required amount refused on add (400)', st == 400 and 'المطلوب' in str(j.get('error', '')), '%s %s' % (st, str(j)[:130]))
st, j, _ = req('POST', '/api/member/add', dict(M, req='abc'), tok=ADMIN)
chk('non-numeric required amount refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/member/add', dict(M, req=0), tok=ADMIN)
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('add with required = 0 still works', st == 200 and bool(MID), '%s' % st)
sqlchk(*('the new member is a row with status نشط', "select status from members where id=%s" % (MID or 0), 'نشط'))
sqlchk(*('the required amount is stored', "select trim(to_char(req,'999999.99')) from members where id=%s" % (MID or 0), '.00'))
sqlchk(*('adding a member is in the audit log', "select count(*) from audit where target='" + NAME + "' and what like '%إضافة%'", '1'))
st, j, _ = req('POST', '/api/member/del', {'id': MID}, tok=ADMIN)
chk('delete keeps the row (archive)', st == 200, st)
sqlchk(*('the deleted row is still there with status محذوف', "select status from members where id=%s" % (MID or 0), 'محذوف'))
sqlchk(*('deleting a member is in the audit log', "select count(*) from audit where what='حذف فرد' and target='" + NAME + "'", '1'))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
