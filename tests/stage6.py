import json, subprocess, urllib.request, urllib.error, re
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
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

ITEM = 'صنف تجربة ' + str(int(__import__('time').time()))[-4:]
st, j, _ = req('GET', '/api/store', tok=ADMIN)
chk('the store screen opens', st == 200 and isinstance(j, dict) and 'items' in j, 'items=%d' % len((j or {}).get('items', [])))
st, j, _ = req('POST', '/api/store', {'op': 'item.add'}, tok=ADMIN)
chk('adding an item with no name is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/store', {'op': 'item.add', 'name': ITEM, 'qty': 10, 'type': 'عادي'}, tok=ADMIN)
chk('adding an item works', st == 200, '%s %s' % (st, str(j)[:110]))
IID = psql("select id from lk_item where name = '%s'" % ITEM)
chk('the item is stored with its quantity', bool(IID) and psql("select qty from lk_item where id=%s" % (IID or 0)) == '10.00', 'id=%s' % IID)

st, j, _ = req('POST', '/api/store', {'op': 'out', 'id': int(IID or 0), 'qty': 99}, tok=ADMIN)
chk('taking out more than the available is refused (409)', st == 409 and 'كمية' in str(j.get('error', '')), '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/store', {'op': 'out', 'id': int(IID or 0), 'qty': 0}, tok=ADMIN)
chk('taking out zero is refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/store', {'op': 'out', 'id': 999999, 'qty': 1}, tok=ADMIN)
chk('taking out an item that does not exist -> 404', st == 404, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/store', {'op': 'out', 'id': int(IID or 0), 'qty': 4, 'who': 'مستلم تجربة'}, tok=ADMIN)
chk('taking out 4 works', st == 200, '%s %s' % (st, str(j)[:110]))
chk('the item keeps its total quantity (available is derived)', psql("select qty from lk_item where id=%s" % (IID or 0)) == '10.00', psql("select qty from lk_item where id=%s" % (IID or 0)))
MOVE = psql("select id from rel_custody where item_id=%s order by id desc limit 1" % (IID or 0))
chk('a custody line was created', bool(MOVE), 'move=%s' % MOVE)
chk('the custody line holds 4 out', psql("select qty from rel_custody where id=%s" % (MOVE or 0)) == '4.00', '')

st, j, _ = req('POST', '/api/store', {'op': 'item.del', 'id': int(IID or 0)}, tok=ADMIN)
chk('deleting an item that still has open custody is refused (400)', st == 400 and 'عهدة' in str(j.get('error', '')), '%s %s' % (st, str(j)[:130]))
st, j, _ = req('POST', '/api/store', {'op': 'return', 'moveId': int(MOVE or 0)}, tok=ADMIN)
chk('marking the custody as returned works', st == 200, '%s %s' % (st, str(j)[:110]))
chk('a normal item returns immediately (no approval needed)', 'رجوع' in psql("select state from rel_custody where id=%s" % (MOVE or 0)), psql("select state from rel_custody where id=%s" % (MOVE or 0)))
st, j, _ = req('POST', '/api/store', {'op': 'approve', 'moveId': int(MOVE or 0)}, tok=ADMIN)
chk('approving an already-returned line is refused (404)', st == 404, '%s %s' % (st, str(j)[:110]))
chk('the quantity went back up to 10', psql("select qty from lk_item where id=%s" % (IID or 0)) == '10.00', psql("select qty from lk_item where id=%s" % (IID or 0)))
chk('the custody line is marked returned', 'رجوع' in psql("select state from rel_custody where id=%s" % (MOVE or 0)), psql("select state from rel_custody where id=%s" % (MOVE or 0)))
st, j, _ = req('POST', '/api/store', {'op': 'return', 'moveId': 999999}, tok=ADMIN)
chk('returning a movement that does not exist -> 404', st == 404, '%s %s' % (st, str(j)[:100]))
st, j, _ = req('POST', '/api/store', {'op': 'approve', 'moveId': 999999}, tok=ADMIN)
chk('approving a movement that does not exist -> 404', st == 404, '%s %s' % (st, str(j)[:100]))
st, j, _ = req('POST', '/api/store', {'op': 'item.del', 'id': int(IID or 0)}, tok=ADMIN)
chk('deleting the item after everything came back works', st == 200, '%s %s' % (st, str(j)[:110]))
chk('the item is gone', psql("select count(*) from lk_item where id=%s" % (IID or 0)) == '0', '')
st, j, _ = req('POST', '/api/store', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown store op -> 4xx not 500', 400 <= st < 500, '%s %s' % (st, str(j)[:100]))

st, j, _ = req('GET', '/api/att', tok=ADMIN)
chk('the attendance screen opens', st == 200, st)
st, j, _ = req('GET', '/api/att/chain', tok=ADMIN)
chk('the attendance chain opens', st == 200, st)

st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
T3 = m.group(1) if m else ''
st, j, _ = req('POST', '/api/store', {'op': 'item.add', 'name': 'صنف ممنوع', 'qty': 1}, tok=T3)
chk('adding a store item is refused for a view-only role (403)', st == 403, st)
st, j, _ = req('GET', '/api/store', tok=T3)
chk('a view-only role can still read the store', st == 200, st)

print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
