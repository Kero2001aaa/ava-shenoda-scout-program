import fs from 'node:fs';
import pg from 'pg';
const url=fs.readFileSync('/tmp/neon_url','utf8').trim();
const pool=new pg.Pool({connectionString:url,ssl:{rejectUnauthorized:false},max:2});
const r=await pool.query('SELECT v FROM kv WHERE k=$1',['db_v1']);
if(!r.rows.length){console.log('no doc');process.exit(1);}
const doc=JSON.parse(r.rows[0].v);
const snap=JSON.parse(fs.readFileSync('/tmp/full.json','utf8')).doc.members;
const snapById={}; snap.forEach(m=>{snapById[m.id]=m.stage;});
let diff=0; const pairs={};
for(const m of doc.members){ const old=snapById[m.id]; if(old!==undefined && old!==m.stage){diff++; const k=(m.sector||'')+': '+old+' -> '+m.stage; pairs[k]=(pairs[k]||0)+1;} }
console.log('doc members',doc.members.length,'differ from snapshot',diff);
console.log(JSON.stringify(pairs,null,1).slice(0,1200));
const fromCounter={}; doc.members.forEach(m=>{fromCounter[m.stage]=(fromCounter[m.stage]||0)+1;});
console.log('live stage distribution',JSON.stringify(fromCounter));
if(process.argv.includes('--fix') && diff){
  let n=0;
  for(const m of doc.members){ const old=snapById[m.id]; if(old!==undefined && old!==m.stage){ m.stage=old; n++; } }
  doc.changes=doc.changes||[];
  doc.changes.push({at:new Date().toISOString(),actor:'agent',kind:'year',field:'المرحلة',before:'',after:'رجوع '+n+' فرد لمرحلتهم قبل اختبار انتقال السنة',note:'استرجاع بعد اختبار'});
  doc.updated_at=new Date().toISOString();
  await pool.query('UPDATE kv SET v=$1, updated_at=now() WHERE k=$2',[JSON.stringify(doc),'db_v1']);
  await pool.query('UPDATE kvver SET v=v+1 WHERE id=1');
  console.log('FIXED',n);
}
await pool.end();
