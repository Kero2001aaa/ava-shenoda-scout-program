import json, os, re, subprocess, time, urllib.request, urllib.error
PROTO='/home/sandbox/proto'; TEST=open('/tmp/test_uri.txt').read().strip(); TOK=open('/tmp/tok_test.txt').read().strip(); BASE='http://127.0.0.1:3999'
def psql(q):
    r=subprocess.run(['psql',TEST,'-At','-c',q],capture_output=True,text=True); return (r.stdout or r.stderr).strip()
def call(m,p,b=None,tok=None):
    d=None if b is None else json.dumps(b,ensure_ascii=False).encode()
    rq=urllib.request.Request(BASE+p,data=d,method=m); rq.add_header('x-scout-session',tok or TOK)
    if d: rq.add_header('content-type','application/json')
    try:
        with urllib.request.urlopen(rq,timeout=5) as r: return r.status
    except urllib.error.HTTPError as e: return e.code
    except Exception as e: return 0
src=open(PROTO+'/src/index.js',encoding='utf-8').read()
m=re.search(r'var ROUTE_ACT = \{(.*?)\n\};', src, re.S)
route_act=dict(re.findall(r'"(/api/[^"]+)":\s*"([a-z]+)"', m.group(1)))
READS=["/api/members","/api/pays","/api/money","/api/cash","/api/report","/api/badges","/api/store","/api/fees","/api/accounts","/api/settings","/api/audit","/api/structure","/api/positions","/api/att","/api/counts","/api/data","/api/rules","/api/tpl","/api/events","/api/summary","/api/export","/api/approvals"]
import sys
ONLY=sys.argv[1] if len(sys.argv)>1 else ''
roles=[('r1',{'add':'edit','del':'edit','nid':'edit','edit':'edit','paid':'edit','view':'edit','money':'edit','export':'edit','health':'edit','accounts':'edit'}),
       ('r2',{'edit':'edit','paid':'edit','view':'edit','money':'edit','accounts':'none'}),
       ('r3',{'view':'view'})]
def cansee(perms,a):
    return perms.get(a,'none') in ('view','edit')
def canwrite(perms,a): return perms.get(a,'none')=='edit'
env=dict(os.environ,DATABASE_URL=TEST,DATA_MODE='tables',PORT='3999')
srv=subprocess.Popen(['node','server.js'],cwd=PROTO,env=env,stdout=open('/tmp/srv50.log','w'),stderr=subprocess.STDOUT)
time.sleep(6)
bad=[]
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
            print(rid,'GET',p,act,'exp',exp,'got',got,flush=True)
            if got!=exp: bad.append((rid,'GET',p,act,'exp %d got %d'%(exp,got)))
        for p,act,body in [('/api/member/edit','edit',{'id':2,'patch':{'notes':'x'}}),('/api/accounts','accounts',{'op':'pending'})]:
            if not canwrite(perms,act):
                got=call('POST',p,body,toks[rid])
                if got!=403: bad.append((rid,'POST',p,act,'exp 403 got %d'%got))
            else:
                got=call('POST',p,body,toks[rid])
                if got==403: bad.append((rid,'POST',p,act,'allowed role but got 403'))
    print('MISMATCHES:',len(bad),flush=True)
    for b in bad: print(' -',b)
finally:
    for rid,_ in roles: psql("delete from sessions where token='TSESS_%s'"%rid)
    srv.terminate(); time.sleep(1)
