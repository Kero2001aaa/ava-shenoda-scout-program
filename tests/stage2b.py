import json, subprocess, urllib.request, urllib.error, re
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
import time as _t
SFX = str(int(_t.time()))[-6:]
U1 = 's2b' + SFX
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
    print(('PASS  ' if cond else 'FAIL  ') + name + ('   [' + str(detail)[:200] + ']' if detail != '' else ''), flush=True)

def sqlchk(name, q, expect):
    SQL.append((name, q, str(expect)))

def flush_sql():
    args = ['psql', TEST, '-At']
    for _, q, _ in SQL: args += ['-c', q]
    r = subprocess.run(args, capture_output=True, text=True)
    lines = [l for l in (r.stdout or '').split('\n')]
    err = (r.stderr or '').strip()
    if err: print('psql stderr:', err[:300])
    for i, (name, q, expect) in enumerate(SQL):
        got = lines[i] if i < len(lines) else '<missing>'
        chk(name, got.strip() == expect, 'got %s want %s' % (got.strip()[:70], expect[:40]))

def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token', 'sid', 'session'):
            if j.get(k): return str(j[k])
    return ''

PW = 'Test1234!'
PWA = 'NewPass1234!'   # كلمة السر اللي «الجزء أ» بيحطها
# الجزء أ: الاختبار بيعمل حسابه بنفسه (مش بيقرأ حالة من ملف اتعمل في تشغيل تاني)
st, j, _ = req('POST', '/api/accounts', {'op': 'add', 'name': 'مراقب تجربة', 'user': U1, 'pass': PW, 'roleId': 'r2'}, tok=ADMIN)
A1 = ((j or {}).get('account') or {}).get('id', '') if isinstance(j, dict) else ''
chk('part A: a fresh account is created for this test', st == 200 and isinstance(j, dict) and j.get('ok') and bool(A1), '%s %s' % (st, str(j)[:90]))
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': PW})
T1 = tok_of(sc, j)
chk('part A: the fresh account logs in with its first password', st == 200 and bool(T1), '%s' % st)
st, j, _ = req('POST', '/api/account/pass', {'old': PW, 'new': PWA}, tok=T1)
chk('part A: the account sets its own password', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
# refresh T1 with the password set in part A
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': PWA})
T1 = tok_of(sc, j) or T1
chk('part A password still works', st == 200 and bool(T1), st)

# 8b. self password change
st, j, _ = req('POST', '/api/account/pass', {'old': 'nope', 'new': 'Another1234!'}, tok=T1)
chk('self password change with a wrong old password -> 401', st == 401, st)
st, j, _ = req('POST', '/api/account/pass', {'old': 'NewPass1234!', 'new': 'short'}, tok=T1)
chk('self password change to a short password refused (400)', st == 400, st)
st, j, _ = req('POST', '/api/account/pass', {'old': 'NewPass1234!', 'new': 'Another1234!'}, tok=T1)
chk('self password change with the right old password -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), st)
st, j, sc = req('POST', '/api/login', {'user': U1, 'pass': 'Another1234!'})
chk('changed password works', st == 200, st)
T1 = tok_of(sc, j) or T1

# 9. logout
st, j, _ = req('POST', '/api/logout', {}, tok=T1)
chk('logout -> ok', st == 200, '%s %s' % (st, str(j)[:80]))
st, j, _ = req('GET', '/api/members', tok=T1)
chk('session is dead after logout (401)', st == 401, st)

# 10. signup -> pending -> approve -> temp password
SU = 's2sg' + SFX
import random as _r2
NID = '3' + '100504' + '01' + '%04d' % _r2.randint(1000, 8999) + '5'
st, j, _ = req('POST', '/api/signup', {'name': 'توقيع تجربة', 'nid': NID, 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': SU})
chk('signup accepted -> pending', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:140]))
st, j, _ = req('POST', '/api/signup', {'name': 'توقيع تجربة', 'nid': NID, 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': SU + 'x'})
chk('signup with the same national id twice refused', st == 400, '%s %s' % (st, str(j)[:120]))
st, j, _ = req('POST', '/api/signup', {'name': 'بلا رقم', 'phone': '01012345678', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': 's2nx' + SFX})
chk('signup with no national id refused', st == 400, '%s %s' % (st, str(j)[:120]))
st, j, _ = req('POST', '/api/signup', {'name': 'تليفون غلط', 'nid': '3' + '100504' + '03' + '%04d' % _r2.randint(1000, 8999) + '5', 'phone': '123', 'birth': '2010-05-04', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'user': 's2ph' + SFX})
chk('signup with a bad phone refused', st == 400, '%s %s' % (st, str(j)[:120]))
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
chk('approving the same request twice is refused', st >= 400, '%s %s' % (st, str(j)[:90]))

# 11. signup -> reject
SU2 = 's2rj' + SFX
NID2 = '3' + '110609' + '02' + '%04d' % _r2.randint(1000, 8999) + '5'
req('POST', '/api/signup', {'name': 'رفض تجربة', 'nid': NID2, 'phone': '01098765432', 'birth': '2011-06-09', 'sector': 'أشبال', 'stage': 'خامسة ابتدائي', 'user': SU2})
st, j, _ = req('GET', '/api/approvals', tok=ADMIN)
pend = j.get('pending', []) if isinstance(j, dict) else []
hit = [p for p in pend if p.get('user') == SU2]
RID = hit[0].get('id', '') if hit else ''
st, j, _ = req('POST', '/api/approvals', {'op': 'reject', 'id': RID}, tok=ADMIN)
chk('reject the pending account', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/login', {'user': SU2, 'pass': 'x'})
chk('rejected account cannot log in', st in (401, 403), st)

# 12. bad data on accounts ops
for body, name in [({'op': 'del', 'id': 'nope'}, 'delete an account that does not exist'),
                   ({'op': 'perms', 'id': 'nope', 'perms': {}}, 'permissions on an account that does not exist'),
                   ({'op': 'role', 'id': 'nope', 'roleId': 'r1'}, 'role change on an account that does not exist'),
                   ({'op': 'active', 'id': 'nope', 'active': False}, 'stop an account that does not exist'),
                   ({}, 'empty body')]:
    st, j, _ = req('POST', '/api/accounts', body, tok=ADMIN)
    chk('%s -> 4xx not 500' % name, st in (400, 404), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/approvals', {'op': 'approve', 'id': 'nope'}, tok=ADMIN)
chk('approving a request that does not exist -> 404', st == 404, st)

# 13. limited roles cannot reach the accounts surface
for rid in ('r2', 'r3'):
    u = 't_' + rid
    st, j, sc = req('POST', '/api/login', {'user': u, 'pass': PW})
    T = tok_of(sc, j)
    if not T:
        req('POST', '/api/accounts', {'op': 'add', 'name': 'x', 'user': u, 'pass': PW, 'roleId': rid}, tok=ADMIN)
        st, j, sc = req('POST', '/api/login', {'user': u, 'pass': PW})
        T = tok_of(sc, j)
    chk('%s session opens' % rid, bool(T), '%s %s' % (st, str(j)[:80]))
    for path, meth, name in [('/api/accounts', 'GET', 'accounts'), ('/api/logins', 'GET', 'login log'),
                             ('/api/approvals', 'GET', 'approvals'), ('/api/reset/code', 'POST', 'temp password')]:
        st, j, _ = req(meth, path, {'id': A1} if meth == 'POST' else None, tok=T)
        chk('%s is refused for %s (403)' % (name, rid), st == 403, '%s %s' % (st, str(j)[:80]))
    st, j, _ = req('GET', '/api/me', tok=T)
    chk('%s can read its own identity' % rid, st == 200 and isinstance(j, dict) and j.get('name'), st)

# 13ب. دور + صلاحيات + إيقاف على نفس الحساب (التأكيدات اللي تحت بتدور على أسطر التدقيق بتاعتهم)
st, j, _ = req('POST', '/api/accounts', {'op': 'role', 'id': A1, 'roleId': 'r3'}, tok=ADMIN)
chk('role change -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/accounts', {'op': 'perms', 'id': A1, 'perms': {'view': 'view'}}, tok=ADMIN)
chk('permissions override -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('POST', '/api/accounts', {'op': 'active', 'id': A1, 'active': False}, tok=ADMIN)
chk('stopping an account -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))

# 14. delete account
st, j, _ = req('POST', '/api/accounts', {'op': 'del', 'id': A1}, tok=ADMIN)
chk('delete account -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:90]))
st, j, _ = req('GET', '/api/accounts', tok=ADMIN)
lst = j.get('accounts', []) if isinstance(j, dict) else []
chk('deleted account is gone from the list', not any(a.get('user') == U1 for a in lst), 'list=%d' % len(lst))
st, j, _ = req('POST', '/api/login', {'user': U1, 'pass': 'Another1234!'})
chk('deleted account cannot log in', st in (401, 403), st)
sqlchk('deleted account leaves no users row', "select count(*) from users where username='%s'" % U1, '0')
sqlchk('deleting an account is in the audit log', "select count(*) from audit where what='حذف حساب' and target='%s'" % U1, '1')
sqlchk('account creation is in the audit log', "select count(*) from audit where what='إنشاء حساب' and target='%s'" % U1, '1')
sqlchk('role change is in the audit log', "select count(*) from audit where what='تغيير دور حساب' and target='%s' and after='r3'" % U1, '1')
sqlchk('permission override is in the audit log', "select count(*) from audit where what='تعديل صلاحيات حساب' and target='%s'" % U1, '1')
sqlchk('stopping an account is in the audit log', "select count(*) from audit where what='إيقاف حساب' and target='%s'" % U1, '1')
sqlchk('temporary password issue is in the audit log', "select count(*) from audit where what='إصدار كلمة سر مؤقتة' and target='%s'" % SU, '1')

flush_sql()
print('\nPART-B SUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
