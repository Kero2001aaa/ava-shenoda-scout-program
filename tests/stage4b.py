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
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:200] + ']' if d != '' else ''), flush=True)
def cash_total(j):
    books = j.get('books') if isinstance(j, dict) and isinstance(j.get('books'), list) else (j if isinstance(j, list) else [])
    t = 0.0
    for b in books:
        for e in (b.get('entries') or []):
            amt = float(e.get('amount') or 0)
            t += amt if e.get('dir') == 'in' else -amt
    return round(t, 2), books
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

SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
NAME = 'رصيد تجربة'
NID = '3' + '120404' + '03' + SER + '5'
M = {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-04-04', 'phone1': '01012345678', 'nid': NID, 'req': 1000}
st, j = req('POST', '/api/member/add', M, tok=ADMIN)
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('member with a known balance is created', st == 200 and bool(KEY), '%s' % st)

st, j0 = req('GET', '/api/cash', tok=ADMIN)
t0, _ = cash_total(j0)
chk('the cash box opens before the payment', st == 200, 'total=%s' % t0)

st, j = req('POST', '/api/pay2', {'key': KEY, 'amount': 400, 'way': 'Cash', 'name': NAME}, tok=ADMIN)
REC = (j or {}).get('receipt', '') if isinstance(j, dict) else ''
chk('payment of 400 recorded', st == 200 and bool(REC), '%s %s' % (st, str(j)[:110]))

st, j1 = req('GET', '/api/cash', tok=ADMIN)
t1, books1 = cash_total(j1)
chk('the cash box total went up by exactly 400', abs((t1 - t0) - 400) < 0.01, 'before=%s after=%s' % (t0, t1))

st, j = req('POST', '/api/pay2', {'void': REC}, tok=ADMIN)
chk('the payment is cancelled', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:120]))

st, j2 = req('GET', '/api/cash', tok=ADMIN)
t2, books2 = cash_total(j2)
chk('the cancelled payment stops counting (total is back to the start)', abs(t2 - t0) < 0.01, 'start=%s after_cancel=%s' % (t0, t2))
outs = [e for b in books2 for e in (b.get('entries') or []) if e.get('dir') == 'out' and (e.get('receipt') == REC or REC in str(e.get('note') or ''))]
chk('the cash box has a reversing line for the receipt', bool(outs), str(outs[:1])[:160])
sqlchk('both cash lines of the payment are linked to the payment row',
       "select count(*) from rel_cash c join rel_payment p on p.id=c.payment_id where p.receipt='" + REC + "'", '2')
sqlchk('the payment row is marked voided', "select voided from rel_payment where receipt='" + REC + "'", '1')
flush_sql()
print('\nCASH TOTAL  start=%s  after_payment=%s  after_cancel=%s' % (t0, t1, t2))
print('SUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
