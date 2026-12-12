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
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

# tokens: admin, view-only (r3), and a role with edit+money but no accounts (r2)
st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = (re.search(r'scout_sid=([0-9a-f]+)', sc or '') or [None, ''])[1]
chk('view-only role signs in', bool(T3), st)
U2 = 't_r2_' + str(int(time.time()))[-5:]
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'user': U2, 'name': 'قائد تجربة', 'pass': 'Test1234!', 'roleId': 'r2'}, tok=ADMIN)
chk('an account with the sector-leader role is created', st == 200 and (j or {}).get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, sc2 = req('POST', '/api/login', {'user': U2, 'pass': 'Test1234!'})
T2 = (re.search(r'scout_sid=([0-9a-f]+)', sc2 or '') or [None, ''])[1]
chk('the sector-leader account signs in', bool(T2), '%s %s' % (st, str(j)[:80]))

# ================= freeze =================
st, j, _ = req('GET', '/api/freeze', tok=ADMIN)
chk('the freeze screen opens', st == 200 and isinstance(j.get('freezes'), list), st)
st, j, _ = req('POST', '/api/freeze', {'op': 'add', 'kind': 'person', 'target': 'كشافة|9999', 'label': 'فرد تجربة'}, tok=ADMIN)
FZ = (j or {}).get('freezes') or []
FID = next((f.get('id') for f in FZ if str(f.get('target')) == 'كشافة|9999'), None)
chk('freezing a person works', st == 200 and bool(FID), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/freeze', {'op': 'add', 'kind': 'person', 'target': 'كشافة|9999'}, tok=ADMIN)
chk('freezing the same target twice is refused', st == 400, st)
st, j, _ = req('POST', '/api/freeze', {'op': 'add', 'kind': 'person'}, tok=ADMIN)
chk('freezing with no target is refused', st == 400, st)
st, j, _ = req('GET', '/api/freeze', tok=ADMIN)
chk('the freeze shows after a reload', 'كشافة|9999' in json.dumps(j.get('freezes') or [], ensure_ascii=False), '')
st, j, _ = req('POST', '/api/freeze', {'op': 'remove', 'id': FID}, tok=ADMIN)
chk('unfreezing works', st == 200 and 'كشافة|9999' not in json.dumps(j.get('freezes') or [], ensure_ascii=False), st)
st, j, _ = req('POST', '/api/freeze', {'op': 'remove', 'id': FID}, tok=ADMIN)
chk('unfreezing something that is gone -> 404', st == 404, st)
st, j, _ = req('POST', '/api/freeze', {'op': 'bulk', 'kind': 'person', 'targets': [{'target': 'كشافة|9001'}, {'target': 'كشافة|9002'}], 'filter': 'اختبار'}, tok=ADMIN)
BATCH = (j or {}).get('batch') or ''
chk('freezing a group of people works', st == 200 and (j or {}).get('added') == 2 and bool(BATCH), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/freeze', {'op': 'unbatch', 'batch': BATCH}, tok=ADMIN)
chk('undoing a whole freeze batch works', st == 200 and (j or {}).get('removed') == 2, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/freeze', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown freeze op -> 400', st == 400, st)
st, j, _ = req('POST', '/api/freeze', {'op': 'add', 'kind': 'person', 'target': 'كشافة|9998'}, tok=T3)
chk('a view-only role cannot freeze (403)', st == 403, st)

# ================= badges =================
st, j, _ = req('GET', '/api/badges', tok=ADMIN)
chk('the badges screen opens', st == 200 and isinstance(j.get('badges'), list) and isinstance(j.get('catalog'), list), st)
st, j, _ = req('POST', '/api/badges', {'op': 'cat_add', 'name': 'شارة اختبار', 'stage': 'أولى اعدادي'}, tok=ADMIN)
CAT = (j or {}).get('catalog') or []
CID = next((c.get('id') for c in CAT if str(c.get('name')) == 'شارة اختبار'), None)
chk('adding a badge to the catalog works', st == 200 and bool(CID), '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/badges', {'op': 'cat_add', 'name': 'شارة اختبار'}, tok=ADMIN)
chk('the same badge twice in the catalog is refused', st == 400, st)
st, j, _ = req('POST', '/api/badges', {'op': 'cat_add', 'name': ''}, tok=ADMIN)
chk('a badge with no name is refused', st == 400, st)
SFX = str(int(time.time()))[-5:]
SER = '%04d' % (int(SFX[:4]) % 9000)
st, j, _ = req('POST', '/api/member/add', {'name': 'شارة تجربة', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + SER + '5'}, tok=ADMIN)
MK = (j or {}).get('key', '')
chk('a synthetic member is created', bool(MK), MK)
st, j, _ = req('POST', '/api/badges', {'op': 'add', 'key': MK, 'cat': CID, 'date': '2026-12-08'}, tok=ADMIN)
BL = (j or {}).get('badges') or []
BID = next((x.get('id') for x in BL if str(x.get('key')) == MK), None)
chk('awarding a badge works', st == 200 and bool(BID), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/badges', tok=ADMIN)
chk('the awarded badge shows after a reload', MK in json.dumps(j.get('badges') or [], ensure_ascii=False), '')
st, j, _ = req('POST', '/api/badges', {'op': 'cat_del', 'id': CID}, tok=ADMIN)
chk('deleting a badge that is already awarded is refused', st == 400, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/badges', {'op': 'add', 'key': 'وهمي|77', 'cat': CID, 'date': '2026-12-08'}, tok=ADMIN)
chk('awarding to a member that does not exist -> 4xx', 400 <= st < 500, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/badges', {'op': 'del', 'id': BID}, tok=ADMIN)
chk('deleting the awarded badge works', st == 200, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/badges', {'op': 'cat_del', 'id': CID}, tok=ADMIN)
chk('deleting the catalog badge works once nothing uses it', st == 200, st)
st, j, _ = req('POST', '/api/badges', {'op': 'cat_add', 'name': 'شارة محاولة'}, tok=T3)
chk('a view-only role cannot add a badge (403)', st == 403, st)

psql("delete from members where name='شارة تجربة'")
st, j, _ = req('POST', '/api/accounts', {'op': 'del', 'id': (j or {}).get('id') or ''}, tok=ADMIN)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
