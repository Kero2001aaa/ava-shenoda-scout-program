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
        with urllib.request.urlopen(rq, timeout=30) as r:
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
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)

st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
m = re.search(r'scout_sid=([0-9a-f]+)', sc or ''); T3 = m.group(1) if m else ''
chk('limited role can sign in', bool(T3), st)
SFX = str(int(time.time()))[-5:]
SER = '%04d' % (int(SFX[:4]) % 9000)
st, j, _ = req('POST', '/api/member/add', {'name': 'منصب تجربة', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + SER + '5'}, tok=ADMIN)
KEY = (j or {}).get('key', ''); MID = (j or {}).get('id', 0)
chk('a synthetic member is created', bool(KEY) and bool(MID), '%s %s' % (KEY, MID))
st, j, _ = req('GET', '/api/positions', tok=ADMIN)
chk('the positions screen opens', st == 200 and isinstance(j.get('positions'), list), 'positions=%d' % len(j.get('positions') or []))
st, j, _ = req('POST', '/api/positions', {'op': 'add', 'label': 'منصب تجربة أ'}, tok=ADMIN)
PA = (j or {}).get('id')
chk('adding a position works', st == 200 and bool(PA), '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/positions', {'op': 'add', 'label': 'منصب تجربة أ'}, tok=ADMIN)
chk('the same position twice is refused', st == 400, st)
st, j, _ = req('POST', '/api/positions', {'op': 'add', 'label': ''}, tok=ADMIN)
chk('a position with no name is refused', st == 400, st)
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PA, 'key': KEY}, tok=ADMIN)
chk('assigning the member works', st == 200 and j.get('ok'), '%s %s' % (st, str(j)[:70]))
row = [x for x in (j.get('positions') or []) if str(x.get('id')) == str(PA)]
chk('the row holds the member and his name', bool(row) and row[0].get('member_key') == KEY and bool(row[0].get('member_name')), row[0] if row else '')
st, j, _ = req('GET', '/api/positions', tok=ADMIN)
row = [x for x in (j.get('positions') or []) if str(x.get('id')) == str(PA)]
chk('the assignment survives a reload', bool(row) and row[0].get('member_key') == KEY, row[0].get('member_key') if row else '')
chk('the stats count the assignment', (j.get('stats') or {}).get('assigned', 0) >= 1, str(j.get('stats')))
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PA, 'key': 'وهمي|99'}, tok=ADMIN)
chk('assigning a member that does not exist -> 404', st == 404, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': 0, 'key': KEY}, tok=ADMIN)
chk('assigning with no position picked -> 400', st == 400, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PA, 'key': ''}, tok=ADMIN)
chk('assigning with no member picked -> 400', st == 400, st)
st, j, _ = req('POST', '/api/positions', {'op': 'add', 'label': 'منصب تجربة ب'}, tok=ADMIN)
PB = (j or {}).get('id')
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PB, 'key': KEY}, tok=ADMIN)
chk('one member cannot hold two positions -> 400', st == 400, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/positions', {'op': 'clear', 'id': PA}, tok=ADMIN)
row = [x for x in (j.get('positions') or []) if str(x.get('id')) == str(PA)]
chk('clearing the position works', st == 200 and bool(row) and row[0].get('member_key') == '', st)
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PB, 'key': KEY}, tok=ADMIN)
chk('he can be assigned after clearing the old one', st == 200 and j.get('ok'), st)
st, j, _ = req('POST', '/api/positions', {'op': 'clear', 'id': PB}, tok=ADMIN)
st, j, _ = req('POST', '/api/positions', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown positions op -> 400', st == 400, st)
st, j, _ = req('POST', '/api/positions', {'op': 'assign', 'id': PA, 'key': KEY}, tok=T3)
chk('a view-only role cannot assign (403)', st == 403, st)
st, j, _ = req('GET', '/api/positions', tok=T3)
chk('a view-only role can read positions', st == 200, st)
st, j, _ = req('POST', '/api/positions', {'op': 'del', 'id': PA}, tok=ADMIN)
chk('deleting a position works', st == 200 and not [x for x in (j.get('positions') or []) if str(x.get('id')) == str(PA)], st)
st, j, _ = req('POST', '/api/positions', {'op': 'del', 'id': PB}, tok=ADMIN)
chk('deleting the second position works', st == 200, st)
st, j, _ = req('POST', '/api/positions', {'op': 'del', 'id': 0}, tok=ADMIN)
chk('deleting with no position picked -> 404 not 500', st == 404, st)
subprocess.run(['psql', TEST, '-At', '-c', "delete from members where name='منصب تجربة'"], capture_output=True, text=True)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
