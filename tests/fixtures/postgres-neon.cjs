'use strict';
// INTEGRATION TEST ONLY. Runs the real room API against a disposable PostgreSQL
// container through psql, as the least-privilege room role. One call is one
// statement, like the production HTTP driver.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),Module=require('node:module');
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||'',/^[a-f0-9]{12,64}$/);
function psql(sql,{role=null,csv=false}={}){return new Promise((resolve,reject)=>{
 const p=spawn('docker',['exec','-i',container,'psql','-X','-q',csv?'--csv':'-At','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres','-d','postgres']);
 let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',reject);
 p.on('close',code=>code===0?resolve(out):reject(Object.assign(Error(err),{code:/ERROR:\s+([0-9A-Z]{5}):/.exec(err)?.[1]})));
 p.stdin.end((role?'SET ROLE '+role+';\n':'')+sql+'\n');
})}
function parse(text){
 const rows=[];let row=[],cell='',quoted=false,was=false;
 const end=()=>{row.push(cell===''&&!was?null:cell);cell='';was=false};
 for(let i=0;i<text.length;i++){const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
  else if(c==='"')quoted=was=true;else if(c===',')end();else if(c==='\n'){end();rows.push(row);row=[]}else cell+=c}
 return rows;
}
const INT=new Set(['capacity','revision','seat','joined_seat','authenticated_seat','smart_seat','hits','people','ready']),JSONS=new Set(['state','reaction_events']),BOOL=new Set(['is_away','signed_in','linked','progression_selected']);
const cast=(name,v)=>v===null?null:name==='ready'?Number(v):INT.has(name)?Number(v):JSONS.has(name)?JSON.parse(v):BOOL.has(name)?v==='t':v;
const literal=v=>v===null||v===undefined?'NULL':Array.isArray(v)?literal('{'+v.join(',')+'}'):typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
const role='pileheads_runtime_access';
let calls=0;
async function query(sql,args=[]){
 calls++;
 const [head,...rows]=parse(await psql('PREPARE q AS '+sql+';\nEXECUTE q'+(args.length?'('+args.map(literal).join(',')+')':'')+';',{role,csv:true}));
 return rows.map(r=>Object.fromEntries(head.map((name,i)=>[name,cast(name,r[i])])));
}
function install(){
 const original=Module._load;
 Module._load=function(spec,...rest){return spec==='@neondatabase/serverless'?{neon:()=>({query})}:original.call(this,spec,...rest)};
}
module.exports={psql,query,install,literal,calls:()=>calls};
