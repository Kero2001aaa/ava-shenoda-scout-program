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
        with urllib.request.urlopen(rq, timeout=25) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:180] + ']' if d != '' else ''), flush=True)
def tok_of(sc, j):
    return ''
SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
NAME = 'معسكر تجربة'
NID = '3' + '120505' + '03' + SER + '5'
st, j = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-05-05', 'phone1': '01012345678', 'nid': NID, 'req': 1000}, tok=ADMIN)
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
chk('member for the camp is created', st == 200 and bool(KEY), '%s %s' % (st, KEY))

st, j = req('GET', '/api/act', tok=ADMIN)
acts = j.get('acts', []) if isinstance(j, dict) else []
chk('the activities screen opens with a camp in it', st == 200 and any(a.get('kind') == 'معسكر' for a in acts), 'acts=%d' % len(acts))
CAMP = next((a.get('id') for a in acts if a.get('kind') == 'معسكر'), 'camp2027')

st, j = req('POST', '/api/act', {'op': 'addcase', 'id': CAMP, 'name': 'حالة تجربة', 'price': -5}, tok=ADMIN)
chk('a case with a negative price is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/act', {'op': 'addcase', 'id': CAMP, 'name': 'حالة تجربة', 'price': 1200}, tok=ADMIN)
chk('adding a case works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
st, j = req('GET', '/api/act', tok=ADMIN)
acts = j.get('acts', []) if isinstance(j, dict) else []
camp = next((a for a in acts if a.get('id') == CAMP), {})
CASES = camp.get('cases') or []
CASE_ID = CASES[-1].get('id') if CASES else ''
chk('the new case is on the camp', bool(CASE_ID), 'cases=%d' % len(CASES))

st, j = req('POST', '/api/act', {'op': 'setcase', 'id': CAMP, 'key': KEY, 'caseId': CASE_ID}, tok=ADMIN)
chk('a case on a member who is not registered is refused (400)', st == 400 and 'مسجل' in str(j.get('error', '')), '%s %s' % (st, str(j)[:120]))
st, j = req('POST', '/api/act', {'op': 'setprice', 'id': CAMP, 'key': KEY, 'price': -1}, tok=ADMIN)
chk('a negative camp price for a member is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/act', {'op': 'register', 'id': CAMP, 'key': KEY}, tok=ADMIN)
chk('registering the member in the camp works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/act', {'op': 'register', 'id': CAMP, 'key': KEY}, tok=ADMIN)
st2, j2 = req('GET', '/api/act', tok=ADMIN)
camp2 = next((a for a in j2.get('acts', []) if a.get('id') == CAMP), {})
chk('registering the same member twice does not duplicate', (camp2.get('regs') or []).count(KEY) == 1, 'regs=%d' % len(camp2.get('regs') or []))
st, j = req('POST', '/api/act', {'op': 'setcase', 'id': CAMP, 'key': KEY, 'caseId': CASE_ID}, tok=ADMIN)
chk('setting a case on a registered member works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/act', {'op': 'delcase', 'id': CAMP, 'caseId': CASE_ID}, tok=ADMIN)
chk('deleting a case that still has members is refused (400)', st == 400 and 'فرد' in str(j.get('error', '')), '%s %s' % (st, str(j)[:130]))
st, j = req('POST', '/api/act', {'op': 'setprice', 'id': CAMP, 'key': KEY, 'price': 900}, tok=ADMIN)
chk('setting a member price works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))

st, j = req('GET', '/api/campfin', tok=ADMIN)
chk('the camp finance screen opens', st == 200, st)
txt = json.dumps(j, ensure_ascii=False)
chk('the camp finance shows the registered member', KEY in txt, '')
st, j = req('GET', '/api/camptiers?id=' + CAMP, tok=ADMIN)
chk('the camp tiers screen opens', st == 200, st)

st, j = req('POST', '/api/pay2', {'key': 'وهمي|1', 'amount': 100, 'way': 'Cash', 'campId': CAMP}, tok=ADMIN)
chk('a camp payment for an unknown member is refused', st == 400, '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/pay2', {'key': KEY, 'amount': 900, 'way': 'Cash', 'campId': CAMP}, tok=ADMIN)
REC = (j or {}).get('receipt', '') if isinstance(j, dict) else ''
chk('a camp payment for a registered member works', st == 200 and bool(REC), '%s %s' % (st, str(j)[:130]))
st, j = req('GET', '/api/campfin', tok=ADMIN)
txt2 = json.dumps(j, ensure_ascii=False)
chk('the camp finance sees the payment', REC and REC in txt2, REC)

st, j = req('POST', '/api/act', {'op': 'unregister', 'id': CAMP, 'key': KEY}, tok=ADMIN)
chk('unregistering the member works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
st, j = req('GET', '/api/act', tok=ADMIN)
camp3 = next((a for a in j.get('acts', []) if a.get('id') == CAMP), {})
chk('the unregistered member leaves the camp list', KEY not in (camp3.get('regs') or []), 'regs=%d' % len(camp3.get('regs') or []))

st, j = req('POST', '/api/act', {'op': 'setcase', 'id': 'nope', 'key': KEY, 'caseId': 'x'}, tok=ADMIN)
chk('an unknown activity -> 404 not 500', st == 404, '%s %s' % (st, str(j)[:100]))
st, j = req('POST', '/api/act', {'op': 'bogus', 'id': CAMP}, tok=ADMIN)
chk('an unknown op -> 400 not 500', st == 400, '%s %s' % (st, str(j)[:100]))

# limited roles
import re as _re
def login(u, pw):
    st, j = req('POST', '/api/login', {'user': u, 'pass': pw})
    return (j or {}).get('token') or (j or {}).get('sid') or ''
st, j = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = ''
# the login answer sets a cookie, so read it from a raw call
rq = urllib.request.Request(BASE + '/api/login', data=json.dumps({'user': 't_r3', 'pass': 'Test1234!'}).encode(), method='POST')
rq.add_header('content-type', 'application/json')
try:
    with urllib.request.urlopen(rq, timeout=25) as r:
        m = _re.search(r'scout_sid=([0-9a-f]+)', r.headers.get('set-cookie') or '')
        T3 = m.group(1) if m else ''
except Exception as e:
    T3 = ''
chk('view-only session opens', bool(T3), T3[:8])
st, j = req('POST', '/api/act', {'op': 'register', 'id': CAMP, 'key': KEY}, tok=T3)
chk('registering in the camp is refused for a view-only role (403)', st == 403, st)
st, j = req('GET', '/api/campfin', tok=T3)
chk('the camp finance screen is refused for a view-only role (403)', st == 403, st)
st, j = req('GET', '/api/act', tok=T3)
chk('a view-only role can still read the activities', st == 200, st)

print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
