import json, os, re, subprocess, sys, time, urllib.request, urllib.error
PROTO='/home/sandbox/proto'; TEST=open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip(); TOK=open('/tmp/tok_test.txt').read().strip(); BASE='http://127.0.0.1:3999'
R=[]
def chk(n,c,d=''):
    R.append((n,bool(c),d)); print(('PASS  ' if c else 'FAIL  ')+n+('   ['+str(d)[:130]+']' if d!='' else ''),flush=True)
def psql(q):
    r=subprocess.run(['psql',TEST,'-At','-c',q],capture_output=True,text=True); return (r.stdout or r.stderr).strip()
def call(m,p,b=None,tok=None):
    d=None if b is None else json.dumps(b,ensure_ascii=False).encode()
    rq=urllib.request.Request(BASE+p,data=d,method=m); rq.add_header('x-scout-session',tok or TOK)
    if d: rq.add_header('content-type','application/json')
    try:
        with urllib.request.urlopen(rq,timeout=20) as r: return r.status
    except urllib.error.HTTPError as e: return e.code
    except Exception as e: return 0
def healthy():
    try:
        with urllib.request.urlopen(BASE+'/api/health',timeout=3) as r: return r.status==200
    except Exception: return False

# --- السيرفر: بنستخدم سيرفر المشغّل لو شغّال، ومبنشغّلش سيرفر تاني على نفس البورت ---
srv=None
if not healthy():
    env=dict(os.environ,DATABASE_URL=TEST,DATA_MODE='tables',PORT='3999')
    srv=subprocess.Popen(['node','server.js'],cwd=PROTO,env=env,stdout=open('/tmp/srv50.log','w'),stderr=subprocess.STDOUT)
    for _ in range(25):
        time.sleep(1)
        if healthy(): break
    chk('the server on 3999 is up (started by the test)', healthy(), 'spawned')
else:
    chk('the server on 3999 is up (already running)', True, 'reused')

src=open(PROTO+'/src/index.js',encoding='utf-8').read()
m=re.search(r'var ROUTE_ACT = \{(.*?)\n\};', src, re.S)
route_act=dict(re.findall(r'"(/api/[^"]+)":\s*"([a-z]+)"', m.group(1)))
READS=["/api/members","/api/pays","/api/money","/api/cash","/api/report","/api/badges","/api/store","/api/fees","/api/accounts","/api/settings","/api/audit","/api/structure","/api/positions","/api/att","/api/counts","/api/data","/api/rules","/api/tpl","/api/events","/api/summary","/api/export","/api/approvals"]
roles=[('r1',{'add':'edit','del':'edit','nid':'edit','edit':'edit','paid':'edit','view':'edit','money':'edit','export':'edit','health':'edit','accounts':'edit'}),
       ('r2',{'edit':'edit','paid':'edit','view':'edit','money':'edit','accounts':'none'}),
       ('r3',{'view':'view'})]
def cansee(perms,a): return perms.get(a,'none') in ('view','edit')
def canwrite(perms,a): return perms.get(a,'none')=='edit'
ONLY=sys.argv[1] if len(sys.argv)>1 else ''
NAME2=psql("select name from members where id=2").strip()
try:
    toks={}
    for rid,perms in roles:
        if ONLY and rid!=ONLY: continue
        u='t_'+rid
        psql("delete from sessions where token='TSESS_%s'" % rid)
        ex=psql("select id from users where username='%s'" % u)
        if not ex:
            call('POST','/api/accounts',{'op':'add','name':'x','user':u,'pass':'Test1234!','roleId':rid})
            ex=psql("select id from users where username='%s'" % u)
        chk('%s: the test user exists' % rid, bool(ex), 'uid=%s' % ex)
        psql("update users set perms='{}'::jsonb, active=true where id='%s'" % ex)
        psql("insert into sessions (token,uid,ts,temp,code_key) values ('TSESS_%s','%s',now(),false,'')" % (rid,ex))
        if rid=='r2':
            psql("update users set sector=(select sector from members where id=2) where username='t_r2'")
        toks[rid]='TSESS_%s'%rid
    for rid,perms in roles:
        if ONLY and rid!=ONLY: continue
        for p in READS:
            act=('audit' if p=='/api/audit' else ('money' if p=='/api/summary' else route_act.get(p,'view')))
            exp=200 if (rid=='r1' or cansee(perms,act)) else 403
            got=call('GET',p,None,toks[rid])
            chk('%s GET %s (%s) -> %s' % (rid,p,act,'200' if exp==200 else '403'), got==exp, 'got %s' % got)
        # POST: المسار نفسه + الصلاحية على الخانة (notes محتاجة صلاحية notes، والاسم مش محتاج)
        # الصلاحيات الفعلية = صلاحيات الدور في مصفوفة الأدوار + أي تجاوز على المستخدم.
        # دور r1 هو الدور الكامل، فمعه notes؛ r2 و r3 لأ.
        NOTES_OK = {'r1': True, 'r2': False, 'r3': False}
        for p,fperm,body in [('/api/member/edit',None,{'id':2,'patch':{'name':NAME2}}),
                             ('/api/member/edit','notes',{'id':2,'patch':{'notes':'x'}}),
                             ('/api/accounts','accounts',{'op':'pending'})]:
            routep = 'edit' if p=='/api/member/edit' else 'accounts'
            if fperm == 'notes':
                allowed = canwrite(perms,routep) and NOTES_OK.get(rid,False)
            else:
                allowed = canwrite(perms,routep) and (fperm is None or canwrite(perms,fperm))
            got=call('POST',p,body,toks[rid])
            chk('%s POST %s (%s) -> %s' % (rid,p,fperm or routep,'not 403' if allowed else '403'),
                (got!=403) if allowed else (got==403), 'got %s' % got)
finally:
    for rid,_ in roles: psql("delete from sessions where token='TSESS_%s'"%rid)
    if srv is not None:
        srv.terminate(); time.sleep(1)
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n,ok,d in R:
    if not ok: print('FAILED:',n,'|',d)
