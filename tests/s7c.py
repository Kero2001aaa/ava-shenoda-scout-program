import json, subprocess, urllib.request, urllib.error, time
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
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

SFX = str(int(time.time()))[-5:]
SERA = '%04d' % (int(SFX[:4]) % 9000); SERB = '%04d' % ((int(SERA) + 1) % 9000)
def mk(name, ser):
    s2, j2 = req('POST', '/api/member/add', {'name': name, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + ser + '5'}, tok=ADMIN)
    return (j2 or {}).get('key', ''), (j2 or {}).get('id', 0), s2, j2
KA, MA, sA, jA = mk('سلسلة تجربة أ', SERA)
KB, MB, sB, jB = mk('سلسلة تجربة ب', SERB)
chk('two synthetic members are created', bool(KA) and bool(KB), '%s %s | %s' % (KA, KB, str(jB)[:60]))
print(psql("insert into rules(id,key,value,enabled) values((select coalesce(max(id),0)+1 from rules),'absence_limit','1',true)"))
print('rule=', psql("select value from rules where key='absence_limit'"))
MEET_ID = 900000 + (int(time.time()) % 90000)
print(psql("insert into lk_meeting(id,name,meeting_date) values(%d,'اجتماع فحص','2026-12-07') on conflict (id) do nothing" % MEET_ID))
print(psql("insert into rel_attendance(id,meeting_id,meeting_date,member_id,name,sector,status,recorded_by) values(%d,%d,'2026-12-07',%d,'%s','كشافة','غايب','فحص')" % (MEET_ID + 1, MEET_ID, MB, 'سلسلة تجربة ب')))
st, j = req('GET', '/api/att/chain', tok=ADMIN)
fl = (j or {}).get('flagged') or []
rowB = [x for x in fl if str(x.get('key')) == KB]
rowA = [x for x in fl if str(x.get('key')) == KA]
chk('the chain lists the member who missed the meeting', st == 200 and bool(rowB), 'limit=%s flagged=%d total=%s' % ((j or {}).get('limit'), len(fl), (j or {}).get('flagged_total')))
chk('the member who attended is not listed', not rowA, str(rowA)[:60])
chk('the missed count is right', bool(rowB) and rowB[0].get('run') == 1, rowB[0].get('run') if rowB else '')
chk('before the call the member shows as not contacted', bool(rowB) and not rowB[0].get('contacted'), '')
st, j = req('POST', '/api/att/chain', {'member_id': MB, 'note': 'اتصلنا واتكلمنا'}, tok=ADMIN)
chk('recording the contact step works', st == 200 and j.get('ok'), st)
st, j = req('GET', '/api/att/chain', tok=ADMIN)
rowB = [x for x in ((j or {}).get('flagged') or []) if str(x.get('key')) == KB]
chk('after the call the chain shows the member as contacted', bool(rowB) and bool(rowB[0].get('contacted')), rowB[0].get('contacted') if rowB else '')
chk('the contact step is in the change log', psql("select count(*) from audit where what='att_contact' and member_id=%d" % MB) != '0', psql("select count(*) from audit where what='att_contact' and member_id=%d" % MB))

psql("delete from rules where key='absence_limit'")
psql("delete from rel_attendance where member_id in (%d,%d)" % (MA, MB))
psql("delete from lk_meeting where id=990001")
psql("delete from audit where what='att_contact' and member_id in (%d,%d)" % (MA, MB))
psql("delete from members where name like 'سلسلة تجربة%'")
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
