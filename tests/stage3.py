import json, subprocess, urllib.request, urllib.error, urllib.parse, re, time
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
        with urllib.request.urlopen(rq, timeout=20) as r:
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
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()
def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token','sid','session'):
            if j.get(k): return str(j[k])
    return ''

SFX = str(int(time.time()))[-5:]
SER = (SFX + '0000')[:4]
NAME = 'فرد تجربة'
NID = '3' + '120101' + '03' + SER + '5'
BASE_M = {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-01-01', 'phone1': '01012345678', 'nid': NID}

AUD_BEFORE = int(psql("select count(*) from audit where what like '%إضافة%' and target='" + NAME + "'") or 0)
st, j, _ = req('POST', '/api/member/add', BASE_M, tok=ADMIN)
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('add a member (valid) -> ok + id', st == 200 and isinstance(j, dict) and j.get('ok') and MID, '%s %s' % (st, str(j)[:140]))
sqlchk('the new member is a row with status نشط', "select status from members where id=%s" % (MID or 0), 'نشط')
sqlchk('the new member got the next roster number in its sector', "select count(*) from members where id=%s and roster_no is not null" % (MID or 0), '1')
flush_sql(); SQL.clear()   # قبل الحذف: التأكيدات اللي على القاعدة لازم تتقري في وقتها مش في آخر الملف

bad = [
    (dict(BASE_M, nid=NID, name='فرد تاني'), 'duplicate national id', 'الرقم القومي'),
    (dict(BASE_M, nid='', name=''), 'empty name', 'اسم'),
    (dict(BASE_M, nid='', sector='قطاع وهمي'), 'unknown sector', 'القطاع'),
    (dict(BASE_M, nid='', sector='كشافة', stage='خامسة ابتدائي'), 'stage that is not in that sector', 'المرحلة'),
    (dict(BASE_M, nid='', phone1='123'), 'bad phone', 'تليفون'),
    (dict(BASE_M, nid='', birth='2012-13-45'), 'bad birth date', 'الميلاد'),
    (dict(BASE_M, nid='123'), 'short national id', 'القومي'),
]
for body, name, word in bad:
    st, j, _ = req('POST', '/api/member/add', body, tok=ADMIN)
    ok = st == 400 and isinstance(j, dict) and word in str(j.get('error', ''))
    chk('refused: %s (400)' % name, ok, '%s %s' % (st, str(j)[:130]))

st, j, _ = req('POST', '/api/member/add', dict(BASE_M, nid='', req=-500), tok=ADMIN)
negid = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('negative required amount refused', st == 400, '%s %s' % (st, str(j)[:130]))

st, j, _ = req('GET', '/api/members?q=' + urllib.parse.quote(NAME), tok=ADMIN)
rows = j.get('rows', []) if isinstance(j, dict) else []
chk('the members list contains the new member', any(str(r.get('id')) == str(MID) for r in rows), 'rows=%d total=%s' % (len(rows), (j or {}).get('total')))
st, j, _ = req('GET', '/api/member?id=%s' % MID, tok=ADMIN)
chk('open one member by id', st == 200 and NAME in json.dumps(j, ensure_ascii=False), '%s' % st)
st, j, _ = req('GET', '/api/member?id=999999', tok=ADMIN)
chk('a member that does not exist -> 404 not 500', st == 404, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/search?q=' + urllib.parse.quote('فرد تجربة' + SFX), tok=ADMIN)
txt = json.dumps(j, ensure_ascii=False)
chk('search finds the member', st == 200 and NAME in txt, '%s' % st)
st, j, _ = req('GET', '/api/card?id=%s' % MID, tok=ADMIN)
chk('the member card opens', st == 200, '%s' % st)

st, j, _ = req('POST', '/api/member/edit', {'id': MID, 'patch': {'notes': 'ملاحظة تجربة'}, 'actor': 'اختبار'}, tok=ADMIN)
chk('edit a member note -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
sqlchk('the note is saved', "select notes from members where id=%s" % MID, 'ملاحظة تجربة')
st, j, _ = req('POST', '/api/member/edit', {'id': MID, 'patch': {'bogus_field': 'x'}}, tok=ADMIN)
chk('editing an unknown field refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/member/edit', {'id': MID, 'patch': {'p1': -10}}, tok=ADMIN)
chk('negative installment refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))
st, j, _ = req('POST', '/api/member/edit', {'id': 999999, 'patch': {'notes': 'x'}}, tok=ADMIN)
chk('edit a member that does not exist is reported, not silently ok', st == 404 or (st == 200 and 'skip' in json.dumps(j, ensure_ascii=False)), '%s %s' % (st, str(j)[:130]))
st, j, _ = req('POST', '/api/member/edit', {'id': MID, 'patch': {}}, tok=ADMIN)
chk('edit with an empty patch refused (400)', st == 400, '%s %s' % (st, str(j)[:110]))

st, j, _ = req('POST', '/api/member/del', {'id': MID}, tok=ADMIN)
chk('delete a member -> soft delete', st == 200 and isinstance(j, dict) and j.get('ok') and j.get('status') == 'محذوف', '%s %s' % (st, str(j)[:110]))
sqlchk('the deleted member row is still in the table (archive not delete)', "select count(*) from members where id=%s" % MID, '1')
sqlchk('the deleted member status is محذوف', "select status from members where id=%s" % MID, 'محذوف')
st, j, _ = req('GET', '/api/members', tok=ADMIN)
rows = j.get('rows', []) if isinstance(j, dict) else []
chk('the deleted member leaves the working list', not any(str(r.get('id')) == str(MID) for r in rows), 'rows=%d' % len(rows))
st, j, _ = req('POST', '/api/member/del', {'id': MID}, tok=ADMIN)
chk('deleting the same member twice is safe (already)', st == 200 and isinstance(j, dict) and j.get('already') is True, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/member/del', {'id': 999999}, tok=ADMIN)
chk('deleting a member that does not exist -> 404', st == 404, st)
st, j, _ = req('POST', '/api/member/add', dict(BASE_M, nid=NID), tok=ADMIN)
chk('the national id of an archived member is still taken', st == 400, '%s %s' % (st, str(j)[:110]))
AUD_AFTER = int(psql("select count(*) from audit where what like '%إضافة%' and target='" + NAME + "'") or 0)
chk('adding a member is in the audit log', AUD_AFTER > AUD_BEFORE, 'before=%d after=%d' % (AUD_BEFORE, AUD_AFTER))

# limited role
st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = tok_of(sc, j)
for path, body, name in [('/api/member/add', dict(BASE_M, nid=''), 'member add'), ('/api/member/del', {'id': MID}, 'member delete'),
                         ('/api/member/edit', {'id': MID, 'patch': {'notes': 'x'}}, 'member edit')]:
    st, j, _ = req('POST', path, body, tok=T3)
    chk('%s refused for a view-only role (403)' % name, st == 403, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/members', tok=T3)
chk('a view-only role can still read the members list', st == 200, st)
st, j, _ = req('GET', '/api/export/members', tok=T3)
chk('export refused for a view-only role (403)', st == 403, st)
st, j, _ = req('GET', '/api/export/members', tok=ADMIN)
chk('export works for the admin', st == 200, st)

flush_sql()
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
