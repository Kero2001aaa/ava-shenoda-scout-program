import json, os, subprocess, time, urllib.request, urllib.error
PROTO='/home/sandbox/proto'; TEST=open('/tmp/test_uri.txt').read().strip(); TOK=open('/tmp/tok_test.txt').read().strip(); BASE='http://127.0.0.1:3999'
def psql(q):
    r=subprocess.run(['psql',TEST,'-At','-c',q],capture_output=True,text=True); return (r.stdout or r.stderr).strip()
def get(p,tok=None):
    rq=urllib.request.Request(BASE+p,method='GET'); rq.add_header('x-scout-session',tok or TOK)
    try:
        with urllib.request.urlopen(rq,timeout=6) as r: return r.status, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
    except Exception as e: return 0, str(e)
env=dict(os.environ,DATABASE_URL=TEST,DATA_MODE='tables',PORT='3999')
srv=subprocess.Popen(['node','server.js'],cwd=PROTO,env=env,stdout=open('/tmp/srv60.log','w'),stderr=subprocess.STDOUT)
time.sleep(6)
try:
    for rid in ['r1','r2','r3']:
        uid=psql("select id from users where username='t_%s'"%rid)
        if rid=='r3':
            psql("update lk_role set perms = perms || '{\"audit\":\"view\"}'::jsonb where id='r3'")
            s3,_=get('/api/audit','TS_%s'%rid)
            print('r3 + explicit audit:view -> /api/audit', s3, flush=True)
            psql("update lk_role set perms = perms - 'audit' where id='r3'")
            s4,_=get('/api/audit','TS_%s'%rid)
            print('r3 audit removed again -> /api/audit', s4, flush=True)
        psql("delete from sessions where token='TS_%s'"%rid)
        psql("insert into sessions (token,uid,ts,temp,code_key) values ('TS_%s','%s',now(),false,'')"%(rid,uid))
        s1,b1=get('/api/audit','TS_%s'%rid)
        s2,b2=get('/api/settings','TS_%s'%rid)
        shown='?'
        if b2.startswith('{'):
            roles=json.loads(b2).get('settings',{}).get('roles',[])
            row=[r for r in roles if r.get('id')==rid]
            shown=row[0]['perms'].get('audit','not-set') if row else '?'
        print(rid,'| /api/audit ->',s1,'| audit in matrix:',shown,flush=True)
        if rid=='r3':
            psql("update lk_role set perms = perms || '{\"audit\":\"view\"}'::jsonb where id='r3'")
            s3,_=get('/api/audit','TS_%s'%rid)
            print('r3 + explicit audit:view -> /api/audit', s3, flush=True)
            psql("update lk_role set perms = perms - 'audit' where id='r3'")
            s4,_=get('/api/audit','TS_%s'%rid)
            print('r3 audit removed again -> /api/audit', s4, flush=True)
        psql("delete from sessions where token='TS_%s'"%rid)
finally:
    srv.terminate(); time.sleep(1)
