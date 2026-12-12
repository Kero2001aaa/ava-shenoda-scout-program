import json, subprocess, urllib.request, urllib.error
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
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:170] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

st, j = req('GET', '/api/years', tok=ADMIN)
years = j.get('years', []) if isinstance(j, dict) else []
chk('the years screen opens with the years', st == 200 and len(years) >= 1, 'years=%d' % len(years))
st, j = req('POST', '/api/years', {'op': 'price', 'label': '2029/2030', 'price': -10}, tok=ADMIN)
chk('a negative year price is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/years', {'op': 'price', 'label': '2029/2030', 'price': 750}, tok=ADMIN)
chk('adding a year with a price works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
chk('the new year is stored', psql("select price from lk_year where label='2029/2030'") == '750.00', psql("select price from lk_year where label='2029/2030'"))
st, j = req('POST', '/api/years', {'op': 'camp_year', 'label': '2031/2032', 'camp_id': 1}, tok=ADMIN)
chk('binding the camp to a year works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
chk('the camp year is stored', psql("select year_id from rel_camp where id=1") == '2', psql("select year_id from rel_camp where id=1"))
st, j = req('POST', '/api/years', {'op': 'camp_year', 'label': 'سنة مش موجودة', 'camp_id': 1}, tok=ADMIN)
chk('binding to a year that does not exist is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/years', {'op': 'camp_year', 'label': '2031/2032', 'camp_id': 999}, tok=ADMIN)
chk('binding a camp that does not exist is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
psql("update rel_camp set year_id = NULL where id = 1")
print('restored rel_camp.year_id to NULL:', psql("select coalesce(year_id::text,'NULL') from rel_camp where id=1"))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
