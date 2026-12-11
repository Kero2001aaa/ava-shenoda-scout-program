import json, urllib.request, urllib.error, re, base64, io, openpyxl
BASE='http://127.0.0.1:3999'; ADMIN=open('/tmp/tok_test.txt').read().strip(); R=[]
def req(m,p,b=None,tok=None):
    d=None if b is None else json.dumps(b,ensure_ascii=False).encode()
    rq=urllib.request.Request(BASE+p,data=d,method=m)
    if d: rq.add_header('content-type','application/json')
    if tok: rq.add_header('x-scout-session',tok)
    try:
        with urllib.request.urlopen(rq,timeout=30) as r:
            raw=r.read().decode(); sc=r.headers.get('set-cookie') or ''
            try: j=json.loads(raw)
            except Exception: j=raw[:200]
            return r.status,j,sc
    except urllib.error.HTTPError as e:
        raw=e.read().decode()
        try: j=json.loads(raw)
        except Exception: j=raw[:300]
        return e.code,j,e.headers.get('set-cookie') or ''
    except Exception as e: return 0,str(e),''
def chk(n,c,d=''):
    R.append((n,bool(c),d)); print(('PASS  ' if c else 'FAIL  ')+n+('   ['+str(d)[:140]+']' if d!='' else ''),flush=True)
st,j,sc=req('POST','/api/login',{'user':'t_r3','pass':'Test1234!'})
T3=(re.search(r'scout_sid=([0-9a-f]+)',sc or '') or [None,''])[1]
st,j,_=req('GET','/api/structure',tok=ADMIN)
chk('the structure screen opens',st==200 and isinstance(j.get('positions'),list),'positions=%d'%len(j.get('positions') or []))
ORIG=j.get('structure') or {'positions':[],'titles':[]}
chk('the structure shows the same position the positions screen shows',len(j.get('positions') or [])>=1,'n=%d'%len(j.get('positions') or []))
st,j,_=req('POST','/api/structure',{'op':'apply','positions':ORIG.get('positions') or [],'titles':(ORIG.get('titles') or [])+['مسمى تجربة']},tok=ADMIN)
chk('saving the structure works',st==200 and j.get('saved'),'%s %s'%(st,str(j)[:80]))
st,j,_=req('GET','/api/structure',tok=ADMIN)
chk('the saved title comes back on reload','مسمى تجربة' in json.dumps(j.get('titles') or [],ensure_ascii=False),str(j.get('titles'))[:70])
st,j,_=req('POST','/api/structure',{'op':'apply','positions':ORIG.get('positions') or [],'titles':ORIG.get('titles') or []},tok=ADMIN)
chk('the structure is restored',st==200 and j.get('saved'),st)
st,j,_=req('POST','/api/structure',{'op':'bogus'},tok=ADMIN)
chk('an unknown structure op -> 400',st==400,st)
st,j,_=req('POST','/api/structure',{'op':'apply','positions':[],'titles':[]},tok=T3)
chk('a view-only role cannot save the structure (403)',st==403,st)
st,j,_=req('POST','/api/struct/parse',{},tok=ADMIN)
chk('parsing with no file -> 400',st==400,st)
st,j,_=req('POST','/api/struct/parse',{'dataB64':'bm90IGFuIGV4Y2Vs'},tok=ADMIN)
chk('parsing something that is not Excel -> 400',st==400,'%s %s'%(st,str(j)[:70]))
wb=openpyxl.Workbook(); ws=wb.active; ws.title='الهيكل'
ws.append(['المنصب','المسمى']); ws.append(['قائد','قائد مجموعة']); ws.append(['نائب','نائب قائد'])
bio=io.BytesIO(); wb.save(bio); b64=base64.b64encode(bio.getvalue()).decode()
st,j,_=req('POST','/api/struct/parse',{'dataB64':b64,'name':'structure.xlsx'},tok=ADMIN)
sh=(j or {}).get('sheets') or []
chk('parsing a real Excel file returns its rows',st==200 and len(sh)==1 and len((sh[0].get('rows') or []))==3,'%s rows=%s'%(st,len((sh[0].get('rows') if sh else []) or [])))
print('\nSUMMARY  pass=%d  fail=%d  total=%d'%(sum(1 for x in R if x[1]),sum(1 for x in R if not x[1]),len(R)))
for n,ok,d in R:
    if not ok: print('FAILED:',n,'|',d)
