# -*- coding: utf-8 -*-
"""٢.٢.١ — تخصيص id موحّد: اختبار تزامن حقيقي.
دفعتين متزامنتين على نفس الفرد → إيصالين مختلفين · صفين في rel_payment · صفين في rel_cash · مفيش خطأ."""
import json, subprocess, threading, time, urllib.request, urllib.error, random
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]
    except Exception as e:
        return 0, str(e)

SER = '%04d' % random.randint(1000, 8999)
NAME = 'فرد تزامن'
NID = '3' + '110505' + '03' + SER + '5'
st, j = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2011-05-05', 'phone1': '01098765432', 'nid': NID}, tok=ADMIN)
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
chk('a member for the concurrency test is created', st == 200 and bool(MID) and bool(KEY), '%s %s' % (st, str(j)[:90]))
PAY0 = int(psql("select count(*) from rel_payment"))
CASH0 = int(psql("select count(*) from rel_cash"))
SEQ0 = int(psql("select coalesce(v,'0') from kv where k='seq'") or 0)

res = {}
def fire(i):
    st, j = req('POST', '/api/pay2', {'key': KEY, 'amount': 50 + i, 'way': 'Cash'}, tok=ADMIN)
    res[i] = (st, j)
t1 = threading.Thread(target=fire, args=(0,)); t2 = threading.Thread(target=fire, args=(1,))
t1.start(); time.sleep(0.02); t2.start(); t1.join(); t2.join()

ok = [i for i in res if res[i][0] == 200]
recs = [res[i][1].get('receipt') for i in ok if isinstance(res[i][1], dict)]
chk('both payments succeeded (no error)', len(ok) == 2, 'statuses %s' % {i: res[i][0] for i in res})
chk('the two receipts are different', len(set(recs)) == 2, 'receipts %s' % recs)
PAY1 = int(psql("select count(*) from rel_payment"))
CASH1 = int(psql("select count(*) from rel_cash"))
chk('rel_payment got exactly two new rows', PAY1 - PAY0 == 2, '%d -> %d' % (PAY0, PAY1))
chk('rel_cash got exactly two new rows', CASH1 - CASH0 == 2, '%d -> %d' % (CASH0, CASH1))
ids = psql("select string_agg(id::text, ',' order by id) from rel_payment where member_id=%s" % (MID or 0))
chk('the two payment rows have different ids', len(set((ids or '').split(','))) == 2, 'ids=%s' % ids)
st, j = req('GET', '/api/pays', tok=ADMIN)
lst = json.dumps(j, ensure_ascii=False)
chk('the payments list shows both receipts', st == 200 and all(r in lst for r in recs), '%s receipts=%s' % (st, recs))
rows = psql("select count(*) from rel_payment where member_id=%s" % (MID or 0))
chk('both rows belong to the same member', rows == '2', 'rows=%s' % rows)

print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, okk, d in R:
    if not okk: print('FAILED:', n, '|', d)
