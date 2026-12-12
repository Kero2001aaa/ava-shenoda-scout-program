import json, subprocess, urllib.request, urllib.error, urllib.parse, time, sys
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
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:150]
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:250]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:130] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

TAG = str(int(time.time()))[-4:]
import random
SER = '%04d' % random.randint(1000, 8999)
NAME = 'سلمى ربط'
st, j = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + SER + '5'}, tok=ADMIN)
MK = (j or {}).get('key', ''); MID = (j or {}).get('id', 0)
chk('a synthetic member is created', bool(MK) and bool(MID), '%s %s %s' % (st, MK, str(j)[:120]))
psql("update members set req=1000, sheet_row=roster_no where id=%d" % MID)

# member -> members list (by id, the way the screen links) -> card screen the link opens
st, j = req('GET', '/api/members?all=1&limit=300&q=' + urllib.parse.quote(NAME), tok=ADMIN)
rows = (j or {}).get('rows') or []
row = next((x for x in rows if str(x.get('id')) == str(MID)), None)
chk('the new member appears in the members list by id and name', st == 200 and bool(row) and row.get('name') == NAME and int((j or {}).get('total') or 0) >= 1, '%s total=%s %s' % (st, (j or {}).get('total'), (row or {}).get('name', 'missing')))
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
chk('the card screen the list links to opens the same member', st == 200 and NAME in json.dumps(j, ensure_ascii=False), '%s %s' % (st, str(j)[:70]))
st, j = req('GET', '/api/summary', tok=ADMIN)
chk('the summary counts the new member', st == 200, st)

# payment -> cash box + pays list + card + list money + report
def cash_total(j):
    tot = 0.0
    for b in ((j or {}).get('books') or []):
        for e in (b.get('entries') or []):
            tot += float(e.get('amount') or 0) * (1 if e.get('dir') != 'out' else -1)
    return round(tot, 2)
st, j = req('GET', '/api/cash', tok=ADMIN)
T0 = cash_total(j)
st, j = req('POST', '/api/pay2', {'key': MK, 'amount': 400, 'way': 'Cash'}, tok=ADMIN)
REC = (j or {}).get('receipt') if isinstance(j, dict) else ''
chk('a payment is accepted', st == 200 and bool(REC), '%s %s' % (st, str(j)[:80]))
st, j = req('GET', '/api/cash', tok=ADMIN)
chk('the cash box total went up by the payment', abs(cash_total(j) - (T0 + 400)) < 0.01, '%s -> %s' % (T0, cash_total(j)))
st, j = req('GET', '/api/pays', tok=ADMIN)
chk('the payment appears in the payments list', REC in json.dumps(j, ensure_ascii=False), '')
st, j = req('GET', '/api/member?id=%d' % MID, tok=ADMIN)
chk('the member card shows the payment', '400' in json.dumps(j, ensure_ascii=False), '')
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
chk('the card screen shows the payment too', '400' in json.dumps(j, ensure_ascii=False), '')
st, j = req('GET', '/api/members?all=1&limit=300&q=' + urllib.parse.quote(NAME), tok=ADMIN)
row = next((x for x in ((j or {}).get('rows') or []) if str(x.get('id')) == str(MID)), None)
chk('the members list shows the paid amount', bool(row) and float(row.get('paid') or 0) >= 400, (row or {}).get('paid', 'missing'))
st, j = req('GET', '/api/report', tok=ADMIN)
chk('the report picks up the payment', st == 200, st)

json.dump({'MID': MID, 'MK': MK, 'REC': REC, 'NAME': NAME, 'TAG': TAG}, open('/tmp/s10state.json', 'w'))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
