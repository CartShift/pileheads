'use strict';
// Quick Play tables against real PostgreSQL: the migration, the grants, and what
// happens when many people press the button in the same instant.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const PG=require('./fixtures/postgres-neon.cjs');PG.install();
Object.assign(process.env,{PILEHEAD_DATABASE_URL:'test',PILEHEAD_SMART_TABLES_SCHEMA_READY:'1',PILEHEAD_SMART_TABLES_ENABLED:'1',PILEHEAD_PLAYER_ORIGIN:'https://table.test'});
const api=require('../api/pilehead.js'),E=require('../packages/game-engine'),Smart=require('../scripts/smart-table.cjs'),Runtime=require('../scripts/runtime-config.cjs');
const admin=async sql=>(await PG.psql(sql)).trim(),hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const token=()=>crypto.randomBytes(32).toString('base64url');
let ip=0;
async function call(body,session,extra={}){
 const out={headers:{}};
 const res={status(s){out.status=s;return this},setHeader(k,v){out.headers[k]=v},json(v){out.body=v;return this},end(){return this}};
 await api({method:'POST',headers:{'content-type':'application/json','x-forwarded-for':'10.0.'+(ip>>8)+'.'+(ip++&255),...(session?{authorization:'Bearer '+session}:{}),...extra},body},res);
 return {...out.body,http:out.status};
}
const quick=(t,b={},extra)=>call({action:'quick-join',...b},t,extra);
const totals=async()=>Object.fromEntries((await admin('SELECT metric,hits FROM pileheads_table_daily ORDER BY metric')).split('\n').filter(Boolean).map(l=>{const[a,b]=l.split('|');return[a,+b]}));
const close=()=>admin('UPDATE pilehead_rooms SET smart_open=NULL,expires_at=now()');
const people=async()=>Number((await PG.query(require('../scripts/smart-table-store.cjs').SQL.people))[0].people);
async function main(){
 const has=async name=>await admin("SELECT to_regclass('public."+name+"') IS NOT NULL")==='t';
 const file=name=>PG.psql(fs.readFileSync('db/'+name,'utf8'));
 if(!await has('pilehead_rooms'))await file('room-schema-development.sql');
 if(await admin("SELECT count(*) FROM pg_roles WHERE rolname='pileheads_runtime_access'")==='0')await file('room-access-roles.sql');
 else await admin('GRANT USAGE ON SCHEMA public TO pileheads_runtime_access; GRANT SELECT,INSERT,UPDATE ON pilehead_rooms,pilehead_members,pilehead_rate_limits TO pileheads_runtime_access');
 if(await admin("SELECT count(*) FROM pg_roles WHERE rolname='pileheads_player_runtime_access'")==='0')await admin('CREATE ROLE pileheads_player_runtime_access NOLOGIN; GRANT USAGE ON SCHEMA public TO pileheads_player_runtime_access');
 if(!await has('pileheads_accounts'))await file('player-accounts-v1.sql');
 if(!await has('pileheads_product_settings'))await file('product-runtime-settings.sql');
 if(!await has('pileheads_match_blocks'))await admin('CREATE TABLE pileheads_match_blocks(account_id uuid REFERENCES pileheads_accounts(id) ON DELETE CASCADE,blocked_account_id uuid REFERENCES pileheads_accounts(id) ON DELETE CASCADE,PRIMARY KEY(account_id,blocked_account_id))');
 await admin('GRANT SELECT ON pileheads_account_sessions,pileheads_match_blocks TO pileheads_runtime_access');
 // A private table that predates the migration must be untouched by it.
 const old=await call({action:'create',name:'Before',humans:2,bots:0});assert.equal(old.http,201);
 await file('smart-tables-v1.sql');await file('smart-tables-v1.sql');
 assert.equal(await admin('SELECT smart_tables FROM pileheads_product_settings'),'f','the switch stays off');
 for(const role of ['pileheads_runtime_access','pileheads_player_runtime_access']){
  const row=JSON.parse(await PG.psql('SELECT row_to_json(r) FROM ('+Runtime.SQL+') r;',{role}));
  assert.equal(row.smart_tables_ready,true,role);assert.equal(row.smart_tables,false);
 }
 assert.equal((await call({action:'join',code:old.code,name:'Friend'})).http,201,'private invitations still work');
 assert.equal(await admin("SELECT has_table_privilege('pileheads_runtime_access','pilehead_rooms','DELETE')"),'f');
 assert.equal(await admin("SELECT has_function_privilege('pileheads_player_runtime_access','pileheads_table_candidate(uuid,text)','EXECUTE')"),'f');

 // Off means off, before any table is touched.
 process.env.PILEHEAD_SMART_TABLES_ENABLED='0';
 assert.deepEqual(await quick(token()),{ok:false,error:'quick_closed',http:403});
 process.env.PILEHEAD_SMART_TABLES_ENABLED='1';
 assert.equal((await quick('short')).http,401);assert.equal((await quick(null)).http,401);

 // One person is never alone and never waits.
 const a=token(),first=await quick(a,{name:'Lucky Otter'});
 assert.equal(first.http,201);assert.equal(first.capacity,Smart.SEATS);assert.equal(first.game.botSeats.length,Smart.SEATS-1);
 assert.equal(first.members.length,1);assert.equal(first.members[0].name,'Lucky Otter');assert.equal(await people(),1,'AI is never counted as a person');
 // Refresh, second tab, lost reply and double tap: always the same seat.
 const again=await Promise.all(Array.from({length:4},()=>quick(a)));
 assert.ok(again.every(x=>x.code===first.code&&x.me===first.me));
 // The next people take AI seats at that table. Typed names never reach strangers.
 const b=token(),second=await quick(b,{name:'my real name'});
 assert.equal(second.code,first.code);assert.notEqual(second.me,first.me);assert.notEqual(second.members.find(m=>m.seat===second.me).name,'my real name');
 const c=token(),third=await quick(c);assert.equal(third.code,first.code);assert.equal(third.game.botSeats.length,0);assert.equal(third.game.assistedRound,undefined);
 const d=token(),fourth=await quick(d);assert.notEqual(fourth.code,first.code,'a full table is left alone');
 assert.deepEqual(await totals(),{seats_joined:2,seats_opened:2,tables_opened:2});
 assert.equal((await call({action:'join',code:first.code,name:'Guess'})).error,'quick_table');
 // Leaving hands the seat to AI; the old token is worthless, and the seat is offered again.
 assert.equal((await call({action:'leave',code:first.code},b)).left,true);
 assert.equal((await call({action:'state',code:first.code},b)).error,'not_member');
 assert.equal((await quick(b)).error,'seat_closed','a used token never opens a second seat');
 const e=token(),fifth=await quick(e);assert.equal(fifth.code,first.code,'the fullest table fills first');assert.equal(fifth.me,second.me);
 // Moving on must not lead straight back to the same table.
 await call({action:'leave',code:fifth.code},e);
 assert.notEqual((await quick(token(),{avoid:first.code})).code,first.code);
 await close();

 // A stampede at an empty club: everyone sits, no seat is shared, and people meet.
 await admin('TRUNCATE pileheads_table_daily');
 const crowd=Array.from({length:18},token),seated=await Promise.all(crowd.map(t=>quick(t)));
 assert.ok(seated.every(x=>x.http===201),JSON.stringify(seated.filter(x=>x.http!==201)));
 assert.equal(new Set(seated.map(x=>x.code+x.me)).size,crowd.length,'no seat is given twice');
 const tables=new Set(seated.map(x=>x.code)).size;
 assert.ok(tables<=9,'18 simultaneous arrivals shared '+tables+' tables');
 const t=await totals();assert.equal(t.seats_opened,tables);assert.equal(t.tables_opened,tables);assert.equal(t.seats_joined,crowd.length-tables);
 assert.equal(await people(),crowd.length);
 for(const code of new Set(seated.map(x=>x.code))){
  const state=JSON.parse(await admin("SELECT state FROM pilehead_rooms WHERE code='"+code+"'"));E.invariant(state);
  const mine=seated.filter(x=>x.code===code);
  assert.equal(state.smart.seats.filter(s=>!s.ai).length,mine.length);
  for(const x of mine)assert.ok(Smart.holds(state,x.me,hash(crowd[seated.indexOf(x)])));
 }
 await close();
 // Someone who loses every race for a shared seat still gets a table.
 const Store=require('../scripts/smart-table-store.cjs').SQL,claim=Store.claim;
 const host=await quick(token());Store.claim=claim.replace('AND expires_at>now()','AND false');
 const unlucky=await quick(token());Store.claim=claim;
 assert.equal(unlucky.http,201,JSON.stringify(unlucky));assert.notEqual(unlucky.code,host.code);
 await close();
 // The same new token twice in the same instant is one seat.
 for(let i=0;i<4;i++){const same=token(),pair=await Promise.all([quick(same),quick(same),quick(same)]);
  assert.ok(pair.every(x=>x.http===201),JSON.stringify(pair.map(x=>x.error)));assert.equal(new Set(pair.map(x=>x.code+x.me)).size,1);
  assert.equal(await admin("SELECT count(*) FROM pilehead_members WHERE token_hash='"+hash(same)+"'"),'1')}
 await close();

 // A table whose only person vanished is not offered to anyone.
 const ghost=await quick(token());await admin("UPDATE pilehead_members SET last_seen_at=now()-interval '40 seconds' WHERE code='"+ghost.code+"'");
 assert.equal(await people(),0);assert.notEqual((await quick(token())).code,ghost.code);await close();

 // People who blocked each other are kept apart, in both directions.
 const signIn=async()=>{const id=crypto.randomUUID(),s=token();await admin("INSERT INTO pileheads_accounts(id,provider,provider_subject) VALUES('"+id+"','google','"+id+"'); INSERT INTO pileheads_account_sessions(account_id,token_hash,expires_at) VALUES('"+id+"','"+hash(s)+"',now()+interval '1 day')");return {id,headers:{cookie:'__Host-pileheads_account='+s,origin:'https://table.test','x-forwarded-host':'table.test'}}};
 const p=await signIn(),q=await signIn(),n=await signIn();
 await admin("INSERT INTO pileheads_match_blocks(account_id,blocked_account_id) VALUES('"+p.id+"','"+q.id+"')");
 const pt=await quick(token(),{},p.headers);assert.equal(pt.http,201);
 const qt=await quick(token(),{},q.headers);assert.notEqual(qt.code,pt.code);
 assert.ok([pt.code,qt.code].includes((await quick(token(),{},n.headers)).code));
 await admin("DELETE FROM pileheads_accounts WHERE id='"+p.id+"'");
 assert.equal(await admin('SELECT count(*) FROM pilehead_members WHERE quick_account_id IS NOT NULL'),'2','deleting an account clears its link');
 await close();

 // Two browsers drive one table at once: every AI action lands exactly once.
 const x=token(),y=token();let view=await quick(x);await quick(y);
 await call({action:'ready',ready:true,code:view.code},x);view=await call({action:'ready',ready:true,code:view.code},y);
 assert.equal(view.game.phase,'play');
 const load=async()=>JSON.parse(await admin("SELECT state FROM pilehead_rooms WHERE code='"+view.code+"'"));
 let acted=0;
 for(let i=0;i<40&&acted<6;i++){
  let s=await load();if(s.phase!=='play')break;
  const plan=Smart.plan(s);
  if(!plan){const seat=s.pendingDump?.seat??s.pendingCounter?.seat??s.turn,own=await call({action:'state',code:view.code},seat===(await call({action:'state',code:view.code},x)).me?x:y);
   const rival=s.people.find(r=>!r.out&&r.seat!==seat).seat,m=own.game.legal[0];
   const done=s.pendingDump?await call({action:'dump-target',target:rival,code:view.code,revision:own.revision},own.me===(await call({action:'state',code:view.code},x)).me?x:y)
    :await call({action:'move',code:view.code,revision:own.revision,move:{...m,...(own.game.players[own.me].hand.concat(own.game.players[own.me].up).find(k=>k.id===m.ids?.[0])?.action==='dump'?{target:rival}:{})}},own.me===(await call({action:'state',code:view.code},x)).me?x:y);
   assert.equal(done.http,200,JSON.stringify(done));continue}
  await new Promise(r=>setTimeout(r,Math.max(0,plan.at-Date.now())));
  const both=await Promise.all([x,y,x,y].map(k=>call({action:'advance',code:view.code},k)));
  assert.ok(both.every(r=>r.http===200));s=await load();acted++;
  assert.ok(both.every(r=>r.game.moves<=s.moves));E.invariant(s);
 }
 assert.ok(acted>=1);
 // Cleanup by the existing maintenance rule removes seats with the table.
 await close();await admin('DELETE FROM pilehead_rooms WHERE expires_at<=now()');
 assert.equal(await admin('SELECT count(*) FROM pilehead_members m JOIN pilehead_rooms r USING(code) WHERE r.smart_open IS NOT NULL'),'0');
 console.log('PASS Quick Play tables on PostgreSQL: migration, grants, off switch, repeat requests, 18 simultaneous arrivals, seat reuse, blocks, driver races and totals');
}
main().catch(e=>{console.error(e);process.exitCode=1});
