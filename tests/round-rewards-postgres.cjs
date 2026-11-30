'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const P=require('../scripts/player-progression.cjs');
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||'',/^[a-f0-9]{12,64}$/);
function sql(input,db='reward_acceptance'){
 const p=spawnSync('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],{input:input+'\n',encoding:'utf8',timeout:30000});
 if(p.error)throw p.error;if(p.status!==0)throw Error(p.stderr);return p.stdout.trim();
}
const quote=v=>v===null?'NULL':"'"+String(v).replaceAll("'","''")+"'";
function exec(statement,args){return sql('PREPARE action AS '+statement+'; EXECUTE action('+args.map(quote).join(',')+');')}
sql('CREATE DATABASE reward_acceptance;','postgres');
for(const path of ['db/player-profiles-v1.sql','db/player-accounts-v1.sql','db/room-schema-development.sql','db/room-round-receipts.sql','db/room-private-history.sql','db/room-player-progression.sql'])sql(fs.readFileSync(path,'utf8'));
// Roles are cluster-wide; the earlier retention job may already have created this group.
sql("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='pileheads_runtime_access') THEN CREATE ROLE pileheads_runtime_access NOLOGIN; END IF; END $$;");
sql(fs.readFileSync('db/room-round-rewards.sql','utf8'));
const account='1c0c6815-e56b-4e6f-a6e3-1b3345c9b986',other='2c0c6815-e56b-4e6f-a6e3-1b3345c9b986',id='3c0c6815-e56b-4e6f-a6e3-1b3345c9b986',code='ABCDEFGH',token='a'.repeat(64),otherToken='b'.repeat(64);
sql("INSERT INTO pileheads_accounts(id,provider,provider_subject) VALUES("+quote(account)+",'google','reward-player'),("+quote(other)+",'google','other');");
sql("INSERT INTO pileheads_account_sessions(token_hash,account_id) VALUES("+quote(token)+","+quote(account)+"),("+quote(otherToken)+","+quote(other)+");");
const state=(round,phase)=>JSON.stringify({roomInstanceId:id,round,phase});
sql("INSERT INTO pilehead_rooms(code,capacity,status,state) VALUES("+quote(code)+",2,'playing',"+quote(state(1,'play'))+"); INSERT INTO pilehead_members(code,seat,display_name,token_hash) VALUES("+quote(code)+",0,'A','seat-a'),("+quote(code)+",1,'B','seat-b');");
function round(n,revision,earn=true){
 sql("UPDATE pilehead_rooms SET state="+quote(state(n,'play'))+",status='playing' WHERE code="+quote(code)+"; INSERT INTO pileheads_round_consents(code,seat,room_instance_id,round_no,account_id,progression_opt_in) VALUES("+[code,0,id,n,account,earn].map(quote).join(",")+");");
 const args=[state(n,'over'),'finished',code,revision,id,n,'pilehead-1.7.0','classic',null,2,2,'{1,2}',5];
 exec(P.SQL.archiveWithRewards,args);exec(P.SQL.archiveWithRewards,args);
}
round(1,0);
assert.equal(sql("SELECT total_xp FROM pileheads_player_progression;"),'10');
assert.equal(exec(P.SQL.reward,[code,'seat-a',token,1]),'10');
assert.equal(exec(P.SQL.reward,[code,'seat-b',token,1]),'');
assert.equal(exec(P.SQL.reward,[code,'seat-a',otherToken,1]),'');
for(let n=2;n<=6;n++)round(n,n-1);
assert.equal(sql("SELECT total_xp FROM pileheads_player_progression;"),'50');
assert.equal(sql("SELECT count(*) FROM pileheads_round_rewards;"),'5');
assert.equal(exec(P.SQL.reward,[code,'seat-a',token,6]),'');
round(7,6,false);
assert.equal(sql("SELECT count(*) FROM pileheads_round_rewards;"),'5');
sql("DELETE FROM pileheads_round_receipts WHERE round_no=1;");
assert.equal(sql("SELECT count(*) FROM pileheads_round_rewards;"),'4');
sql("DELETE FROM pileheads_accounts WHERE id="+quote(account)+";");
assert.equal(sql("SELECT count(*) FROM pileheads_round_rewards;"),'0');
console.log('PASS round rewards: atomic receipts, cap, duplicate CAS, seat/account isolation and cascading deletion');
