import json, subprocess, urllib.request, urllib.error, time
TEST=open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip(); BASE='http://127.0.0.1:3999'
ADMIN=open('/tmp/tok_test.txt').read().strip(); R=[]
def req(m,p,b=None,tok=None):
    d=None if b is None else json.dumps(b,ensure_ascii=False).encode()
    rq=urllib.request.Request(BASE+p,data=d,method=m)
    if d: rq.add_header('content-type','application/json')
    if tok: rq.add_header('x-scout-session',tok)
    try:
        with urllib.request.urlopen(rq,timeout=40) as r:
            raw=r.read().decode()
            try: j=json.loads(raw)
            except Exception: j=raw[:200]
            return r.status,j
    except urllib.error.HTTPError as e:
        raw=e.read().decode()
        try: j=json.loads(raw)
        except Exception: j=raw[:300]
        return e.code,j
    except Exception as e: return 0,str(e)
def chk(n,c,d=''):
    R.append((n,bool(c),d)); print(('PASS  ' if c else 'FAIL  ')+n+('   ['+str(d)[:150]+']' if d!='' else ''),flush=True)
def psql(q):
    r=subprocess.run(['psql',TEST,'-At','-c',q],capture_output=True,text=True); return (r.stdout or r.stderr).strip()
SFX=str(int(time.time()))[-5:]; SER='%04d'%(int(SFX[:4])%9000)
st,j=req('POST','/api/member/add',{'name':'دفعة ذرية ٢','sector':'كشافة','stage':'أولى اعدادي','birth':'2012-07-07','phone1':'01012345678','nid':'3'+'120707'+'03'+SER+'5'},tok=ADMIN)
MID=(j or {}).get('id',0); KEYM=(j or {}).get('key','')
psql("update members set req=5000, sheet_row=roster_no where id=%d"%MID)
chk('a synthetic member is ready', bool(MID) and bool(KEYM), '%s %s'%(MID,KEYM))
_fid='fee-atomic2-1'
psql("delete from rel_member_fee where fee_id='%s'"%_fid)
psql("delete from lk_fee where id='%s'"%_fid)
psql("insert into lk_fee(id, name, kind, price, active) values ('%s','رسم فحص','fixed',5000,true)"%_fid)
psql("insert into rel_member_fee(id, member_id, fee_id, ts, who) values ((select coalesce(max(id),0)+1 from rel_member_fee), %d,'%s',now(),'test')"%(MID,_fid))
paid0=psql("select paid::text from members where id=%d"%MID)
psql("""create or replace function atomic_fail_audit() returns trigger as $$ begin
  if NEW.what = 'تسجيل دفعة' then raise exception 'forced failure for atomicity test'; end if; return NEW; end; $$ language plpgsql""")
psql("drop trigger if exists t_atomic_audit on audit")
psql("create trigger t_atomic_audit before insert on audit for each row execute function atomic_fail_audit()")
p0=psql("select count(*) from rel_payment"); c0=psql("select count(*) from rel_cash")
st,j=req('POST','/api/pay',{'id':MID,'amount':700,'way':'Cash'},tok=ADMIN)
chk('the payment reports failure instead of success', st!=200 or (isinstance(j,dict) and (j.get('error') or j.get('ok') is False)), '%s %s'%(st,str(j)[:110]))
chk('no payment row was left behind', psql("select count(*) from rel_payment where amount=700")=='0', psql("select count(*) from rel_payment where amount=700"))
chk('the payment count did not change', p0==psql("select count(*) from rel_payment"), '%s -> %s'%(p0,psql("select count(*) from rel_payment")))
chk('the cash-box line count did not change', c0==psql("select count(*) from rel_cash"), '%s -> %s'%(c0,psql("select count(*) from rel_cash")))
chk('the member paid amount did not change', psql("select paid::text from members where id=%d"%MID)==paid0, '%s -> %s'%(paid0,psql("select paid::text from members where id=%d"%MID)))
chk('no installment slot was left filled', psql("select coalesce(p1::text,'0') from members where id=%d"%MID) in ('0','0.00',''), psql("select coalesce(p1::text,'-') from members where id=%d"%MID))
psql("drop trigger if exists t_atomic_audit on audit")
st,j=req('POST','/api/pay',{'id':MID,'amount':700,'way':'Cash'},tok=ADMIN)
chk('with the trigger off the same payment works', st==200 and (j or {}).get('ok'), '%s %s'%(st,str(j)[:90]))
chk('and it leaves exactly one payment row', psql("select count(*) from rel_payment where amount=700")=='1', psql("select count(*) from rel_payment where amount=700"))
psql("delete from rel_payment where amount=700 or member_id=%d"%MID)
psql("delete from rel_cash where amount=700")
psql("delete from audit where member_id=%d"%MID)
psql("delete from members where id=%d"%MID)
psql("drop function if exists atomic_fail_audit()")
print('\nSUMMARY  pass=%d  fail=%d  total=%d'%(sum(1 for x in R if x[1]),sum(1 for x in R if not x[1]),len(R)))
for n,ok,d in R:
    if not ok: print('FAILED:',n,'|',d)
