'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||'',/^[a-f0-9]{12,64}$/);
const db='rivalry_acceptance',role='pileheads_player_runtime_access';
function psql(input,database=db,asRole=false){
 const r=spawnSync('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d',database],{input:(asRole?'SET ROLE '+role+';\n':'')+input+'\n',encoding:'utf8',timeout:30000});
 if(r.error)throw r.error;if(r.status!==0)throw Error(r.stderr);return r.stdout.trim();
}
const q=v=>"'"+String(v).replaceAll("'","''")+"'";
psql('CREATE DATABASE '+db+';','postgres');
psql("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='pileheads_runtime_access') THEN CREATE ROLE pileheads_runtime_access NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='pileheads_player_runtime_access') THEN CREATE ROLE pileheads_player_runtime_access NOLOGIN; END IF; END $$;");
for(const path of ['db/player-profiles-v1.sql','db/player-accounts-v1.sql','db/room-schema-development.sql','db/room-round-receipts.sql','db/room-private-history.sql','db/product-runtime-settings.sql','db/player-friends-v1.sql'])psql(fs.readFileSync(path,'utf8'));
psql('CREATE TABLE public.pileheads_match_blocks(account_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,blocked_account_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,PRIMARY KEY(account_id,blocked_account_id));');
psql(fs.readFileSync('db/player-rivalries-v1.sql','utf8'));
const actors=Array.from({length:3},()=>({id:crypto.randomUUID(),key:crypto.randomBytes(32).toString('hex')}));
const [a,b,c]=actors;
for(const actor of actors)psql("INSERT INTO pileheads_accounts(id,provider,provider_subject) VALUES("+q(actor.id)+",'google',"+q(actor.id)+"); INSERT INTO pileheads_account_sessions(account_id,token_hash) VALUES("+q(actor.id)+","+q(actor.key)+");");
const friend=psql('INSERT INTO pileheads_friendships(account_a,account_b) VALUES(least('+q(a.id)+'::uuid,'+q(b.id)+'::uuid),greatest('+q(a.id)+'::uuid,'+q(b.id)+'::uuid)) RETURNING id;');
const act=(actor,action='status',id=friend)=>JSON.parse(psql('SELECT public.pileheads_rivalry_action('+[actor.key,action,id].map(q).join(',')+');',db,true));
function round(won,{both=true,humans=2,old=false,expired=false}={}){
 const id=crypto.randomUUID();
 const date=old?"now()-interval '1 day'":expired?"now()-interval '91 days'":"clock_timestamp()";
 psql("INSERT INTO pileheads_round_receipts(room_instance_id,round_no,rules_version,endgame_rule,player_count,human_count,placements,moves,recorded_at,expires_at) VALUES("+q(id)+",1,'pilehead-1.8.0','classic',2,"+humans+","+q(won?'{1,2}':'{2,1}')+",20,"+date+","+date+"+interval '90 days'); INSERT INTO pileheads_player_rounds(room_instance_id,round_no,account_id,seat) VALUES("+q(id)+",1,"+q(a.id)+",0)"+(both?",("+q(id)+",1,"+q(b.id)+",1)":"")+";");
}
assert.equal(act(a,'enable').ok,false,'feature defaults off');
psql("UPDATE pileheads_product_settings SET privacy_reviewed=true,accounts=true,round_history=true,private_history=true,friends=true,rivalries=true;");
round(true,{old:true});
assert.equal(act(a,'enable').active,false);
assert.equal(act(c,'status').ok,false);
assert.equal(act(c,'enable').ok,false);
assert.equal(act(b,'enable').active,true);
assert.equal(act(a).stats.games,0,'no historical backfill');
round(true);round(false);round(true);round(true);
round(false,{both:false});round(false,{humans:1});round(false,{expired:true});
assert.deepEqual(act(a).stats,{games:4,wins:3,losses:1,recent:['W','W','L','W'],streak:2});
assert.deepEqual(act(b).stats,{games:4,wins:1,losses:3,recent:['L','L','W','L'],streak:-2});
assert.equal(act(a,'enable').stats.games,4,'idempotent consent');
psql('INSERT INTO pileheads_match_blocks VALUES('+q(b.id)+','+q(a.id)+');');
assert.equal(act(a).ok,false);assert.equal(act(b).ok,false);
assert.equal(act(a,'disable').ok,true,'withdrawal works despite block');
psql('DELETE FROM pileheads_match_blocks;');
assert.equal(act(b).active,false);
act(a,'enable');act(b,'enable');
assert.equal(act(a).stats.games,0,'fresh mutual consent resets scope');
assert.throws(()=>psql('SELECT * FROM pileheads_rivalry_consents;',db,true),/permission denied/i);
psql('DELETE FROM pileheads_accounts WHERE id='+q(b.id)+';');
assert.equal(act(a).ok,false);assert.equal(psql('SELECT count(*) FROM pileheads_rivalry_consents;'),'0');
console.log('PASS private rivalry SQL: cross-room outcomes, mutual consent, expiry, authorization, blocks, withdrawal and deletion');
