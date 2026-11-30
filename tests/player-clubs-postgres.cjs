'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||'',/^[a-f0-9]{12,64}$/);
const role='pileheads_player_runtime_access';
function psql(sql,asRole=false){return new Promise((resolve,reject)=>{
 const p=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres']);
 let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error(err)));
 p.stdin.end((asRole?'SET ROLE '+role+';\n':'')+sql+'\n');
})}
const q=v=>v===null?'NULL':"'"+String(v).replaceAll("'","''")+"'";
async function main(){
 // Earlier profile acceptance creates accounts in this disposable database.
 await psql('CREATE ROLE '+role+' NOLOGIN; CREATE ROLE pileheads_runtime_access NOLOGIN; GRANT USAGE ON SCHEMA public TO '+role+';');
 await psql(fs.readFileSync('db/product-runtime-settings.sql','utf8'));
 await psql('CREATE TABLE public.pileheads_match_blocks(account_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,blocked_account_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,PRIMARY KEY(account_id,blocked_account_id));');
 await psql(fs.readFileSync('db/player-clubs-v1.sql','utf8'));
 const actors=await Promise.all(Array.from({length:4},async()=>{
  const id=crypto.randomUUID(),key=crypto.randomBytes(32).toString('hex');
  await psql("INSERT INTO pileheads_accounts(id,provider,provider_subject) VALUES("+q(id)+",'google',"+q(id)+"); INSERT INTO pileheads_account_sessions(account_id,token_hash) VALUES("+q(id)+","+q(key)+");");
  return {id,key};
 }));
 const [a,b,c,d]=actors;
 const act=async(w,action,id=null,value=null)=>JSON.parse(await psql('SELECT public.pileheads_club_action('+[w.key,action,id,value].map(q).join(',')+');',true));
 const invite=()=>crypto.randomBytes(32).toString('hex');
 const created=await act(a,'club-create',null,'Sunday Pile');assert.equal(created.ok,true);
 const id=created.id;assert.equal((await act(b,'club-list')).clubs.length,0);
 assert.equal((await act(b,'club-delete',id)).ok,false);
 const token=invite();assert.equal((await act(a,'club-invite',id,token)).ok,true);
 const joined=await Promise.all([act(b,'club-join',null,token),act(c,'club-join',null,token)]);
 assert.equal(joined.filter(x=>x.ok).length,1);
 const member=joined[0].ok?b:c;
 assert.equal((await act(member,'club-list')).clubs[0].owner,false);
 assert.equal((await act(member,'club-roster',id)).ok,false);
 const roster=await act(a,'club-roster',id);assert.equal(roster.members.length,1);assert.equal(roster.members[0].account_id,undefined);
 const second=invite();await act(a,'club-invite',id,second);
 await psql('INSERT INTO pileheads_match_blocks VALUES('+q(a.id)+','+q(d.id)+');');
 assert.equal((await act(d,'club-join',null,second)).ok,false);
 assert.equal((await act(a,'club-remove',id,roster.members[0].id)).ok,true);
 assert.equal((await act(member,'club-list')).clubs.length,0);
 const third=invite();await act(a,'club-invite',id,third);assert.equal((await act(member,'club-join',null,second)).ok,false);assert.equal((await act(member,'club-join',null,third)).ok,true);
 assert.equal((await act(member,'club-leave',id)).ok,true);
 await assert.rejects(psql('SELECT * FROM public.pileheads_clubs;',true),/permission denied/i);
 await psql('DELETE FROM pileheads_accounts WHERE id='+q(a.id)+';');
 assert.equal(await psql('SELECT count(*) FROM pileheads_clubs WHERE id='+q(id)+';'),'0');
 console.log('PASS isolated club SQL: membership, one-use concurrent invite, owner controls, blocks, least privilege and cascading deletion');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
