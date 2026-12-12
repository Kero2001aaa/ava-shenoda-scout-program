import json, subprocess, urllib.request, urllib.error, re, time, base64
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
def names(j):
    return [str(e.get('name') or '') for e in ((j or {}).get('events') or [])]

st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = (re.search(r'scout_sid=([0-9a-f]+)', sc or '') or [None, ''])[1]
st, j, _ = req('GET', '/api/events', tok=ADMIN)
chk('the events screen shows the camp again', st == 200 and any('معسكر' in n for n in names(j)), 'n=%d %s' % (len(names(j)), names(j)[:3]))
chk('the camp is stored in the events table now', psql("select count(*) from lk_event") != '0', psql("select count(*) from lk_event"))
st, j, _ = req('POST', '/api/events', {'op': 'add', 'name': 'فعالية اختبار', 'kind': 'فعالية'}, tok=ADMIN)
EV = (j or {}).get('events') or []
EID = next((e.get('id') for e in EV if str(e.get('name')) == 'فعالية اختبار'), None)
chk('adding an event works', st == 200 and bool(EID), '%s %s' % (st, str(j)[:70]))
st, j, _ = req('GET', '/api/events', tok=ADMIN)
chk('the new event survives a reload', 'فعالية اختبار' in names(j), names(j))
st, j, _ = req('POST', '/api/events', {'op': 'set', 'id': EID, 'patch': {'name': 'فعالية معدلة', 'dates': '2026-12-20'}}, tok=ADMIN)
st, j, _ = req('GET', '/api/events', tok=ADMIN)
row = next((e for e in ((j or {}).get('events') or []) if str(e.get('id')) == str(EID)), None)
chk('the edit survives a reload', bool(row) and str(row.get('name')) == 'فعالية معدلة' and str(row.get('dates')) == '2026-12-20', row.get('name') if row else '')
SFX = str(int(time.time()))[-5:]
SER = '%04d' % (int(SFX[:4]) % 9000)
st, j, _ = req('POST', '/api/member/add', {'name': 'فعالية تجربة', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + SER + '5'}, tok=ADMIN)
MK = (j or {}).get('key', '')
chk('a synthetic member is created', bool(MK), MK)
st, j, _ = req('POST', '/api/events', {'op': 'register', 'id': EID, 'key': MK}, tok=ADMIN)
st, j, _ = req('GET', '/api/events', tok=ADMIN)
row = next((e for e in ((j or {}).get('events') or []) if str(e.get('id')) == str(EID)), None)
chk('registering a person survives a reload', bool(row) and MK in (row.get('regs') or []), (row.get('regs') if row else ''))
st, j, _ = req('POST', '/api/events', {'op': 'unregister', 'id': EID, 'key': MK}, tok=ADMIN)
st, j, _ = req('GET', '/api/events', tok=ADMIN)
row = next((e for e in ((j or {}).get('events') or []) if str(e.get('id')) == str(EID)), None)
chk('unregistering survives a reload', bool(row) and MK not in (row.get('regs') or []), (row.get('regs') if row else ''))
st, j, _ = req('POST', '/api/events', {'op': 'del', 'id': EID}, tok=ADMIN)
st, j, _ = req('GET', '/api/events', tok=ADMIN)
chk('deleting the event survives a reload', 'فعالية معدلة' not in names(j), names(j))
st, j, _ = req('GET', '/api/events', tok=T3)
chk('a role without money permission is refused the events screen (403)', st == 403, st)
B64 = base64.b64encode('الاسم: {{name}} — القطاع: {{sector}}'.encode()).decode()
st, j, _ = req('POST', '/api/tpl', {'op': 'add', 'name': 'قالب فحص', 'filename': 'z.txt', 'dataB64': B64}, tok=ADMIN)
TID = ((j or {}).get('template') or {}).get('id')
chk('uploading a template works', st == 200 and bool(TID), '%s %s' % (st, str(j)[:70]))
st, j, _ = req('GET', '/api/tpl', tok=ADMIN)
row = next((x for x in ((j or {}).get('templates') or []) if str(x.get('id')) == str(TID)), None)
chk('the template and its fields survive a reload', bool(row) and set(['name', 'sector']).issubset(set(row.get('fields') or [])), row.get('fields') if row else '')
st, j, _ = req('POST', '/api/tpl', {'op': 'del', 'id': TID}, tok=ADMIN)
st, j, _ = req('GET', '/api/tpl', tok=ADMIN)
chk('deleting the template works', not any(str(x.get('id')) == str(TID) for x in ((j or {}).get('templates') or [])), st)
psql("delete from members where name='فعالية تجربة'")
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
