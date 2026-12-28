'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {createPlayerCards}=require('../scripts/player-card.cjs'),{digest}=require('../scripts/account-store.cjs'),Runtime=require('../scripts/runtime-config.cjs');
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||'',/^[a-f0-9]{12,64}$/);
const role='pileheads_player_runtime_access';
function psql(sql,asRole=false){return new Promise((resolve,reject)=>{
 const p=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres']);
 let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error(err)));
 p.stdin.end((asRole?'SET ROLE '+role+';\n':'')+sql+'\n');
})}
const q=v=>v===null?'NULL':Array.isArray(v)?q('{'+v.map(x=>'"'+x+'"').join(',')+'}'):"'"+String(v).replaceAll("'","''")+"'";
async function main(){
 // Runs after player-clubs-postgres.cjs, which creates the settings row and role.
 await psql('GRANT SELECT ON pileheads_account_sessions TO '+role+';');
 const migration=fs.readFileSync('db/player-cards-v1.sql','utf8');
 await psql(migration);await psql(migration);
 assert.equal(await psql('SELECT player_cards FROM pileheads_product_settings;'),'f','switch stays off');
 const settings=async()=>JSON.parse(await psql('SELECT row_to_json(r) FROM ('+Runtime.SQL+') r;',true));
 let row=await settings();assert.equal(row.player_cards_ready,true);assert.equal(row.player_cards,false);
 const cards=createPlayerCards(async(sql,args)=>{
  const text=await psql('PREPARE card_action AS '+sql+'; EXECUTE card_action('+args.map(q).join(',')+');',true);
  if(!text)return[];
  const [rounds,firsts,stamps,trophies,portrait,title]=text.split('|');
  return [{rounds:+rounds,firsts:+firsts,stamps:+stamps,trophies:trophies.slice(1,-1).split(',').filter(Boolean),portrait:portrait||null,title:title||null}];
 });
 const person=async(expired=false)=>{
  const id=crypto.randomUUID(),token=crypto.randomBytes(32).toString('base64url');
  await psql("INSERT INTO pileheads_accounts(id,provider,provider_subject) VALUES("+q(id)+",'google',"+q(id)+"); INSERT INTO pileheads_account_sessions(account_id,token_hash,expires_at) VALUES("+q(id)+","+q(digest(token))+",now()+interval '"+(expired?'-1':'1')+" day');");
  return {id,token};
 };
 const a=await person(),b=await person(),old=await person(true);
 const card=(x={})=>({rounds:3,firsts:1,stamps:0,trophies:['first-out'],portrait:null,title:null,...x});
 const none={saved:false,card:null};
 assert.deepEqual(await cards(a.token,{action:'card_status'}),none);
 assert.deepEqual(await cards(a.token,{action:'card_sync',card:card()}),none,'sync never creates a row');
 assert.deepEqual(await cards(a.token,{action:'card_save',confirm:true,card:card()}),{saved:true,card:card()});
 assert.deepEqual(await cards(b.token,{action:'card_status'}),none,'another account sees nothing');
 assert.deepEqual(await cards(old.token,{action:'card_save',confirm:true,card:card()}),none,'expired session cannot save');
 const second=card({rounds:2,firsts:2,stamps:3,trophies:['burn'],portrait:'cool',title:'burn'});
 const merged=card({rounds:3,firsts:2,stamps:3,trophies:['burn','first-out'],portrait:'cool',title:'burn'});
 assert.deepEqual(await cards(a.token,{action:'card_save',confirm:true,card:second}),{saved:true,card:merged});
 const racing=await Promise.all([5,9,7].map(rounds=>cards(a.token,{action:'card_sync',card:card({rounds})})));
 assert.ok(racing.every(r=>r.saved));assert.equal((await cards(a.token,{action:'card_status'})).card.rounds,9);
 await assert.rejects(psql("UPDATE pileheads_player_cards SET trophies=ARRAY['fake'];",true),/check constraint/);
 await assert.rejects(psql('DELETE FROM pileheads_player_cards;',true),/permission denied/);
 await psql('DELETE FROM pileheads_accounts WHERE id='+q(a.id)+';');
 assert.equal(await psql('SELECT count(*) FROM pileheads_player_cards;'),'0','account deletion removes the card');
 console.log('PASS player cards PostgreSQL: explicit save, monotone merge, isolation, expiry, least privilege and cascade');
}
main().catch(e=>{console.error(e);process.exitCode=1});
