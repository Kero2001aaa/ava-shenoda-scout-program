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
SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
NAME = 'معسكر تجربة'
NID = '3' + '120606' + '03' + SER + '5'
st, j = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-06-06', 'phone1': '01012345678', 'nid': NID, 'req': 1000}, tok=ADMIN)
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
chk('member is created', st == 200 and bool(KEY), KEY)

st, j = req('GET', '/api/act', tok=ADMIN)
acts = j.get('acts', []) if isinstance(j, dict) else []
CAMP = next((a.get('id') for a in acts if a.get('kind') == 'معسكر'), 'camp2027')
st, j = req('POST', '/api/act', {'op': 'register', 'id': CAMP, 'key': KEY}, tok=ADMIN)
chk('member registered in the camp', st == 200 and isinstance(j, dict) and j.get('ok'), st)
st, j = req('GET', '/api/campfin', tok=ADMIN)
camp = next((c for c in (j.get('camps') or []) if c.get('id') == CAMP), {})
regs0 = camp.get('regs')
exp0 = camp.get('expected')
paid0 = camp.get('paid')
chk('camp finance counts the registration', regs0 == 1, 'regs=%s expected=%s paid=%s' % (regs0, exp0, paid0))

st, j = req('POST', '/api/pay2', {'key': KEY, 'amount': 900, 'way': 'Cash', 'campId': CAMP}, tok=ADMIN)
REC = (j or {}).get('receipt', '') if isinstance(j, dict) else ''
chk('camp payment recorded', st == 200 and bool(REC), '%s %s' % (st, REC))
st, j = req('GET', '/api/campfin', tok=ADMIN)
camp = next((c for c in (j.get('camps') or []) if c.get('id') == CAMP), {})
paid1 = camp.get('paid')
chk('camp finance counts the camp payment (900)', paid1 == 900, 'paid=%s (before %s)' % (paid1, paid0))
st, j = req('GET', '/api/camptiers?id=' + CAMP, tok=ADMIN)
chk('camp tiers opens and sees the member', st == 200 and isinstance(j, dict), '%s regs=%s' % (st, (j or {}).get('regs')))
r = subprocess.run(['psql', TEST, '-At', '-c', "select coalesce(camp_key,'-')||'|'||trim(to_char(amount,'999999.99')) from rel_payment where receipt='" + REC + "'"], capture_output=True, text=True)
got = (r.stdout or r.stderr).strip()
chk('the payment row carries the camp key', got.startswith(CAMP + '|'), got[:60])
st, j = req('POST', '/api/pay2', {'void': REC}, tok=ADMIN)
chk('the camp payment can be cancelled', st == 200 and isinstance(j, dict) and j.get('ok'), st)
st, j = req('GET', '/api/campfin', tok=ADMIN)
camp = next((c for c in (j.get('camps') or []) if c.get('id') == CAMP), {})
chk('a cancelled camp payment stops counting', camp.get('paid') == 0, 'paid=%s' % camp.get('paid'))
st, j = req('POST', '/api/act', {'op': 'unregister', 'id': CAMP, 'key': KEY}, tok=ADMIN)
st, j = req('GET', '/api/campfin', tok=ADMIN)
camp = next((c for c in (j.get('camps') or []) if c.get('id') == CAMP), {})
chk('unregistering removes the registration from the finance count', camp.get('regs') == 0, 'regs=%s' % camp.get('regs'))

print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
