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
        with urllib.request.urlopen(rq, timeout=30) as r:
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
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
m = re.search(r'scout_sid=([0-9a-f]+)', sc or ''); T3 = m.group(1) if m else ''
chk('limited role can sign in', bool(T3), st)

SFX = str(int(time.time()))[-5:]
def mk(name, ser):
    nid = '3' + '120707' + '03' + ser + '5'
    s2, j2, _ = req('POST', '/api/member/add', {'name': name, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': nid}, tok=ADMIN)
    return (j2 or {}).get('key', ''), (j2 or {}).get('id', 0)
SERA = '%04d' % (int(SFX[:4]) % 9000)
SERB = '%04d' % ((int(SERA) + 1) % 9000)
KA, MA = mk('حضور تجربة أ', SERA)
KB, MB = mk('حضور تجربة ب', SERB)
chk('two synthetic members are created', bool(KA) and bool(KB) and bool(MA) and bool(MB), '%s/%s %s/%s' % (KA, MA, KB, MB))

st, j, _ = req('GET', '/api/att', tok=ADMIN)
chk('the attendance screen opens', st == 200 and isinstance(j.get('att'), list), st)
st, j, _ = req('POST', '/api/att', {'op': 'mark', 'keys': [KB], 'event': 'اجتماع تجربة', 'date': '2026-12-06'}, tok=ADMIN)
chk('marking present works', st == 200 and j.get('marked') == 1, '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/att', tok=ADMIN)
chk('the marked member shows in the list', KB in json.dumps(j, ensure_ascii=False), '')
st, j, _ = req('POST', '/api/att', {'op': 'mark', 'keys': ['وهمي|99'], 'event': 'اجتماع تجربة', 'date': '2026-12-06'}, tok=ADMIN)
chk('an unknown member comes back as unresolved, not silent', st == 200 and 'وهمي|99' in (j.get('unresolved') or []), str(j.get('unresolved'))[:60])
st, j, _ = req('POST', '/api/att', {'op': 'mark', 'keys': [], 'event': 'x', 'date': '2026-12-06'}, tok=ADMIN)
chk('an empty mark list does nothing', st == 200 and j.get('marked') == 0, st)
st, j, _ = req('POST', '/api/att', {'op': 'bogus'}, tok=ADMIN)
chk('an unknown attendance op -> 4xx', 400 <= st < 500, st)
st, j, _ = req('POST', '/api/att', {'op': 'mark', 'keys': [KA], 'event': 'x', 'date': '2026-12-06'}, tok=T3)
chk('a view-only role cannot mark attendance (403)', st == 403, st)

# absence chain: limit 1 so one missed meeting flags the member
psql("insert into rules(id,key,value,enabled) values((select coalesce(max(id),0)+1 from rules),'absence_limit','1',true) on conflict (key) do update set value='1', enabled=true")
# مسار الحضور بيسجّل حضور بس (status=present)؛ عشان نجرّب سلسلة الغياب لازم سطر غياب، فبنسجّله هنا
psql("insert into rel_attendance(id, member_id, meeting_date, status, name, sector) values((select coalesce(max(id),0)+1 from rel_attendance), %d, '2026-12-06', 'غايب', 'حضور تجربة أ', 'كشافة')" % MA)
st, j, _ = req('GET', '/api/att/chain', tok=ADMIN)
fl = (j or {}).get('flagged') or []
rowA = [x for x in fl if str(x.get('key')) == KA]
chk('the chain flags the member who missed the meeting', st == 200 and bool(rowA) and rowA[0].get('run') >= 1, 'flagged=%d total=%s' % (len(fl), (j or {}).get('flagged_total')))
chk('before the call the member shows as not contacted', bool(rowA) and not rowA[0].get('contacted'), rowA[0].get('contacted') if rowA else '')
st, j, _ = req('POST', '/api/att/chain', {'member_id': MA, 'note': 'تواصل تجربة'}, tok=ADMIN)
chk('recording a contact step works', st == 200 and j.get('ok'), '%s %s' % (st, str(j)[:90]))
chk('the contact step is saved in the change log', psql("select count(*) from audit where what='att_contact' and member_id=%d" % MA) != '0', psql("select count(*) from audit where what='att_contact' and member_id=%d" % MA))
st, j, _ = req('GET', '/api/att/chain', tok=ADMIN)
rowA = [x for x in ((j or {}).get('flagged') or []) if str(x.get('key')) == KA]
chk('after the call the chain shows the member as contacted', bool(rowA) and bool(rowA[0].get('contacted')), rowA[0].get('contacted') if rowA else '')
st, j, _ = req('POST', '/api/att/chain', {'member_id': 0}, tok=ADMIN)
chk('a contact step with no member -> 400', st == 400, st)
st, j, _ = req('POST', '/api/att/chain', {'member_id': 999999}, tok=ADMIN)
chk('a contact step for a member that does not exist -> 404', st == 404, '%s %s' % (st, str(j)[:70]))
st, j, _ = req('POST', '/api/att/chain', {'member_id': MA}, tok=T3)
chk('a view-only role cannot write a contact step (403)', st == 403, st)
st, j, _ = req('GET', '/api/att/chain', tok=T3)
chk('a view-only role can read the chain', st == 200, st)
st, j, _ = req('POST', '/api/att', {'op': 'del', 'key': KB, 'date': '2026-12-06'}, tok=ADMIN)
chk('deleting attendance works', st == 200 and j.get('ok'), '%s %s' % (st, str(j)[:80]))
st, j, _ = req('POST', '/api/att', {'op': 'del', 'key': KB, 'date': '2026-12-06'}, tok=ADMIN)
chk('deleting attendance that is gone -> 404', st == 404, st)

# cleanup
psql("delete from rules where key='absence_limit'")
psql("delete from rel_attendance where member_id in (%d,%d)" % (MA, MB))
psql("delete from lk_meeting where name='اجتماع تجربة'")
psql("delete from audit where what='att_contact' and member_id in (%d,%d)" % (MA, MB))
psql("delete from members where name like 'حضور تجربة%'")
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
