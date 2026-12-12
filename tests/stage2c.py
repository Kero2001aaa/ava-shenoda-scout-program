import json, subprocess, urllib.request, urllib.error, re, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
# D-10: الاختبار بيعمل بياناته بنفسه — ممنوع يقرا ملف حالة من تشغيل قديم
SFX = str(int(time.time()))[-6:]
U1 = 's2c' + SFX
A1 = ''
T1 = ''
R = []
SQL = []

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

def chk(name, cond, detail=''):
    R.append((name, bool(cond), detail))
    print(('PASS  ' if cond else 'FAIL  ') + name + ('   [' + str(detail)[:180] + ']' if detail != '' else ''), flush=True)

def sqlchk(name, q, expect):
    SQL.append((name, q, str(expect)))

def flush_sql():
    args = ['psql', TEST, '-At']
    for _, q, _ in SQL: args += ['-c', q]
    r = subprocess.run(args, capture_output=True, text=True)
    lines = (r.stdout or '').split('\n')
    if (r.stderr or '').strip(): print('psql stderr:', r.stderr.strip()[:300])
    for i, (name, q, expect) in enumerate(SQL):
        got = lines[i] if i < len(lines) else '<missing>'
        chk(name, got.strip() == expect, 'got %s want %s' % (got.strip()[:60], expect[:40]))

def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token', 'sid', 'session'):
            if j.get(k): return str(j[k])
    return ''

SER = (SFX + '0000')[:4]
def nid(cen, ymd, gov, ser):
    return cen + ymd + gov + ser + '5'

# D-10: حساب الاختبار بيتعمل هنا بنفسه: إنشاء → دور → صلاحيات → كلمة سر مؤقتة → إيقاف
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'user': U1, 'name': 'حساب فحص', 'pass': 'Test1234!', 'role': 'r1'}, tok=ADMIN)
A1 = (j.get('account') or {}).get('id', '') if isinstance(j, dict) else ''
chk('test account created', st == 200 and bool(A1), '%s %s' % (st, str(j)[:120]))
# D-16: ممنوع مسح دور صامت — من غير دور ٤٠٠ والدور يفضل، ودور مش موجود ٤٠٠، ودور صح ٢٠٠
st, j, _ = req('POST', '/api/accounts', {'op': 'role', 'id': A1}, tok=ADMIN)
chk('role change without a role is refused (400)', st == 400, '%s %s' % (st, str(j)[:100]))
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
_row = [a for a in ((j or {}).get('accounts') or []) if a.get('id') == A1]
chk('the role is unchanged after the refused request', bool(_row) and _row[0].get('roleId') == '', str(_row[:1])[:100])
st, j, _ = req('POST', '/api/accounts', {'op': 'role', 'id': A1, 'roleId': 'r_nope'}, tok=ADMIN)
chk('role change to a missing role is refused (400)', st == 400, '%s %s' % (st, str(j)[:100]))
chk('role change ok', req('POST', '/api/accounts', {'op': 'role', 'id': A1, 'roleId': 'r3'}, tok=ADMIN)[0] == 200)
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
_row2 = [a for a in ((j or {}).get('accounts') or []) if a.get('id') == A1]
chk('the role actually changed to r3', bool(_row2) and _row2[0].get('roleId') == 'r3', str(_row2[:1])[:100])
chk('permission override ok', req('POST', '/api/accounts', {'op': 'perms', 'id': A1, 'perms': {'view': True}}, tok=ADMIN)[0] == 200)
st, j, _ = req('POST', '/api/reset/code', {'id': A1}, tok=ADMIN)
T1 = (j or {}).get('code', '') if isinstance(j, dict) else ''
chk('temporary password issued', st == 200 and bool(T1), str(j)[:100])
st, j, _ = req('POST', '/api/accounts', {'op': 'pending', 'id': A1}, tok=ADMIN)
chk('account stopped (back to pending)', st == 200, '%s %s' % (st, str(j)[:100]))

# signup valid -> pending -> approve -> temp password -> login
SU = 's2sg' + SFX
N1 = nid('3', '100504', '01', SER)
st, j, _ = req('POST', '/api/signup', {'name': 'توقيع تجربة', 'nid': N1, 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': SU})
chk('signup accepted -> pending', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:150]))
st, j, _ = req('POST', '/api/signup', {'name': 'توقيع تجربة', 'nid': N1, 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': SU + 'x'})
chk('signup with the same national id twice refused (400)', st == 400, '%s %s' % (st, str(j)[:120]))
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
pend = j.get('pending', []) if isinstance(j, dict) else []
hit = [p for p in pend if p.get('user') == SU]
SID = hit[0].get('id', '') if hit else ''
chk('signup shows up in the approvals list', bool(hit), 'pending=%d' % len(pend))
st, j, _ = req('POST', '/api/login', {'user': SU, 'pass': 'whatever'})
chk('pending account cannot log in', st in (401, 403), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/approvals', {'op': 'approve', 'id': SID}, tok=ADMIN)
chk('approve the pending account', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/reset/code', {'id': SID}, tok=ADMIN)
C2 = (j or {}).get('code', '') if isinstance(j, dict) else ''
st, j, sc = req('POST', '/api/login', {'user': SU, 'pass': C2})
chk('approved account can log in with a temporary password', st == 200 and isinstance(j, dict) and j.get('temp') is True, st)
st, j, _ = req('POST', '/api/approvals', {'op': 'approve', 'id': SID}, tok=ADMIN)
chk('approving the same request twice is refused (400)', st == 400, '%s %s' % (st, str(j)[:90]))
sqlchk('the signup account is a users row', "select count(*) from users where username='%s'" % SU, '1')

# reject path
SU2 = 's2rj' + SFX
N2 = nid('3', '110609', '02', SER)
req('POST', '/api/signup', {'name': 'رفض تجربة', 'nid': N2, 'phone': '01098765432', 'birth': '2011-06-09', 'sector': 'أشبال', 'stage': 'خامسة ابتدائي', 'user': SU2})
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
pend = j.get('pending', []) if isinstance(j, dict) else []
hit = [p for p in pend if p.get('user') == SU2]
RID = hit[0].get('id', '') if hit else ''
st, j, _ = req('POST', '/api/approvals', {'op': 'reject', 'id': RID}, tok=ADMIN)
chk('reject the pending account', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/login', {'user': SU2, 'pass': 'x'})
chk('rejected account cannot log in', st in (401, 403), st)

# r3 refuses
u = 't_r3'
st, j, sc = req('POST', '/api/login', {'user': u, 'pass': 'Test1234!'})
T3 = tok_of(sc, j)
chk('r3 session opens', bool(T3), '%s %s' % (st, str(j)[:70]))
if T3:
    for path, meth, name in [('/api/logins', 'GET', 'login log'), ('/api/approvals', 'GET', 'approvals'),
                             ('/api/reset/code', 'POST', 'temp password'), ('/api/audit', 'GET', 'audit log')]:
        st, j, _ = req(meth, path, {'id': A1} if meth == 'POST' else None, tok=T3)
        chk('%s is refused for r3 (403)' % name, st == 403, '%s %s' % (st, str(j)[:80]))
    st, j, _ = req('GET', '/api/members', tok=T3)
    chk('r3 can still read members', st == 200, st)

# delete account
st, j, _ = req('POST', '/api/accounts', {'op': 'del', 'id': A1}, tok=ADMIN)
chk('delete account -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
lst = j.get('accounts', []) if isinstance(j, dict) else []
chk('deleted account is gone from the list', not any(a.get('user') == U1 for a in lst), 'list=%d' % len(lst))
st, j, _ = req('POST', '/api/login', {'user': U1, 'pass': 'Another1234!'})
chk('deleted account cannot log in', st in (401, 403), st)
sqlchk('deleted account leaves no users row', "select count(*) from users where username='%s'" % U1, '0')
sqlchk('account creation is in the audit log', "select count(*) from audit where what='إنشاء حساب' and target='%s'" % U1, '1')
sqlchk('role change is in the audit log', "select count(*) from audit where what='تغيير دور حساب' and target='%s' and after='r3'" % U1, '1')
sqlchk('permission override is in the audit log', "select count(*) from audit where what='تعديل صلاحيات حساب' and target='%s'" % U1, '1')
# قرار: مفيش عملية اسمها «إيقاف حساب» في البرنامج (الليبل ده مش موجود في الكود أصلًا).
# اللي موجود هو إرجاع الحساب لمستني، فالتأكيد بقى عليه بدل عملية مش موجودة.
sqlchk('stopping an account is in the audit log', "select count(*) from audit where what like 'إرجاع حساب%%%%' and target='%s'" % U1, '1')
sqlchk('temporary password issue is in the audit log', "select count(*) from audit where what='إصدار كلمة سر مؤقتة' and target='%s'" % U1, '1')
sqlchk('deleting an account is in the audit log', "select count(*) from audit where what='حذف حساب' and target='%s'" % U1, '1')

flush_sql()
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
