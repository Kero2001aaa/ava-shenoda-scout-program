import json, os, subprocess, sys, time, urllib.request, urllib.error
PROTO='/home/sandbox/proto'; TEST=open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip(); TOK=open('/tmp/tok_test.txt').read().strip(); BASE='http://127.0.0.1:3999'
R=[]
def chk(n,c,d=''):
    R.append((n,bool(c),d)); print(('PASS  ' if c else 'FAIL  ')+n+('   ['+str(d)[:130]+']' if d!='' else ''),flush=True)
def psql(q):
    r=subprocess.run(['psql',TEST,'-At','-c',q],capture_output=True,text=True); return (r.stdout or r.stderr).strip()
def get(p,tok=None):
    rq=urllib.request.Request(BASE+p,method='GET'); rq.add_header('x-scout-session',tok or TOK)
    try:
        with urllib.request.urlopen(rq,timeout=20) as r: return r.status, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
    except Exception as e: return 0, str(e)
def post(p,b,tok=None):
    d=json.dumps(b,ensure_ascii=False).encode()
    rq=urllib.request.Request(BASE+p,data=d,method='POST'); rq.add_header('x-scout-session',tok or TOK); rq.add_header('content-type','application/json')
    try:
        with urllib.request.urlopen(rq,timeout=20) as r: return r.status
    except urllib.error.HTTPError as e: return e.code
    except Exception as e: return 0
def healthy():
    try:
        with urllib.request.urlopen(BASE+'/api/health',timeout=3) as r: return r.status==200
    except Exception: return False

srv=None
if not healthy():
    env=dict(os.environ,DATABASE_URL=TEST,DATA_MODE='tables',PORT='3999')
    srv=subprocess.Popen(['node','server.js'],cwd=PROTO,env=env,stdout=open('/tmp/srv60.log','w'),stderr=subprocess.STDOUT)
    for _ in range(25):
        time.sleep(1)
        if healthy(): break
    chk('the server on 3999 is up (started by the test)', healthy(), 'spawned')
else:
    chk('the server on 3999 is up (already running)', True, 'reused')

try:
    # مستخدمين تجربة مستقلين (مش بنعتمد على ملف تاني)
    for rid in ['r1','r2','r3']:
        u='t_'+rid
        psql("delete from sessions where token='TS_%s'" % rid)
        ex=psql("select id from users where username='%s'" % u)
        if not ex:
            post('/api/accounts',{'op':'add','name':'x','user':u,'pass':'Test1234!','roleId':rid})
            ex=psql("select id from users where username='%s'" % u)
        chk('%s: the test user exists' % rid, bool(ex), 'uid=%s' % ex)
        psql("update users set perms='{}'::jsonb, active=true where id='%s'" % ex)
        psql("insert into sessions (token,uid,ts,temp,code_key) values ('TS_%s','%s',now(),false,'')" % (rid,ex))
    # r1 أدمن: كل حاجة
    s,_=get('/api/audit','TS_r1'); chk('r1 (admin) GET /api/audit -> 200', s==200, 'got %s' % s)
    s,_=get('/api/settings','TS_r1'); chk('r1 (admin) GET /api/settings -> 200', s==200, 'got %s' % s)
    # r2: معاه edit/paid/view/money بس، مش audit
    s,_=get('/api/audit','TS_r2'); chk('r2 (no audit perm) GET /api/audit -> 403', s==403, 'got %s' % s)
    # r3: view بس
    s,_=get('/api/audit','TS_r3'); chk('r3 (view only) GET /api/audit -> 403', s==403, 'got %s' % s)
    # r3 + صلاحية audit:view صريحة في مصفوفة الأدوار
    psql("update lk_role set perms = perms || '{\"audit\":\"view\"}'::jsonb where id='r3'")
    s,_=get('/api/audit','TS_r3'); chk('r3 + explicit audit:view -> /api/audit 200', s==200, 'got %s' % s)
    psql("update lk_role set perms = perms - 'audit' where id='r3'")
    s,_=get('/api/audit','TS_r3'); chk('r3 after audit removed again -> /api/audit 403', s==403, 'got %s' % s)
    # المصفوفة اللي بتظهر في /api/settings (للعرض فقط، مش تأكيد)
    s2,b2=get('/api/settings','TS_r1')
    if s2==200 and b2.startswith('{'):
        rws=json.loads(b2).get('settings',{}).get('roles',[])
        for rid in ['r1','r2','r3']:
            row=[r for r in rws if r.get('id')==rid]
            print('   matrix %s audit=%s' % (rid, (row[0]['perms'].get('audit','not-set') if row else '?')), flush=True)
finally:
    for rid in ['r1','r2','r3']: psql("delete from sessions where token='TS_%s'"%rid)
    if srv is not None:
        srv.terminate(); time.sleep(1)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n,ok,d in R:
    if not ok: print('FAILED:',n,'|',d)
