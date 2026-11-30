'use strict';
// Deliberately only operates on the disposable CI Docker container.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawn,spawnSync}=require('node:child_process');
const id=process.env.PG_TEST_CONTAINER;
assert.match(id||'',/^[a-f0-9]{12,64}$/);
const args=['exec','-i',id,'psql','-X','-At','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'];
function psql(sql){
 const p=spawnSync('docker',args,{input:sql+'\n',encoding:'utf8',timeout:15000});
 if(p.error)throw p.error;
 assert.equal(p.status,0,p.stderr);return p.stdout;
}
const code='NOTIFY23',channel='pilehead_room_changed_v1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 psql(fs.readFileSync('db/room-realtime-notify.sql','utf8'));
 // Migration is intentionally re-runnable.
 psql(fs.readFileSync('db/room-realtime-notify.sql','utf8'));
 psql("INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('"+code+"',2,'lobby','{}');");
 const receiver=spawn('docker',args,{stdio:['pipe','pipe','pipe']});
 let output='',errors='',ended=false;
 receiver.stdout.on('data',d=>output+=d.toString());
 receiver.stderr.on('data',d=>errors+=d.toString());
 receiver.on('exit',()=>ended=true);
 receiver.on('error',e=>{errors+=e.message;ended=true});
 receiver.stdin.on('error',()=>{});
 async function waitFor(predicate){
  const end=Date.now()+5000;
  while(!predicate()){
   if(ended||Date.now()>end)throw Error('Notification receiver failed: '+errors+' '+output);
   await sleep(20);
  }
 }
 function events(){return [...output.matchAll(/Asynchronous notification "([^"]+)" with payload "([^"]*)"/g)].map(m=>[m[1],m[2]])}
 async function flush(marker){
  receiver.stdin.write("SELECT '"+marker+"';\n");
  await waitFor(()=>output.includes(marker));
  // psql prints pending notifications after the SQL result. A second
  // command ensures that the preceding command's notifications were drained.
  receiver.stdin.write("SELECT '"+marker+"_DRAIN';\n");
  await waitFor(()=>output.includes(marker+'_DRAIN'));
 }
 try{
  receiver.stdin.write('LISTEN '+channel+';\n');
  await flush('LISTEN_READY');
  psql("SET ROLE pileheads_runtime_access; BEGIN; UPDATE pilehead_rooms SET revision=revision+1 WHERE code='"+code+"'; ROLLBACK;");
  await flush('ROLLED_BACK');
  assert.equal(events().length,0,'rolled-back updates cannot emit events');
  psql("SET ROLE pileheads_runtime_access; UPDATE pilehead_rooms SET updated_at=now() WHERE code='"+code+"'; UPDATE pilehead_rooms SET state=state WHERE code='"+code+"';");
  await flush('UNCHANGED');
  assert.equal(events().length,0,'unrelated and unchanged writes do not notify');
  psql("SET ROLE pileheads_runtime_access; UPDATE pilehead_rooms SET revision=revision+1 WHERE code='"+code+"';");
  await flush('REVISION_COMMITTED');
  await waitFor(()=>events().length===1);
  assert.deepEqual(events(),[[channel,code]],'committed revision emits only a routing code');
  psql("SET ROLE pileheads_runtime_access; UPDATE pilehead_rooms SET state=jsonb_set(state,'{reactionEvents}','[{\"kind\":\"gg\"}]') WHERE code='"+code+"';");
  await flush('REACTION_COMMITTED');
  await waitFor(()=>events().length===2);
  assert.deepEqual(events(),[[channel,code],[channel,code]],'reactions emit the same minimal routing payload');
  psql("DROP TRIGGER pilehead_room_notify_v1 ON public.pilehead_rooms; DROP FUNCTION public.pilehead_notify_room_change_v1();");
  psql("SET ROLE pileheads_runtime_access; UPDATE pilehead_rooms SET revision=revision+1 WHERE code='"+code+"';");
  await flush('DISABLED');
  assert.equal(events().length,2,'rollback removes event emission');
  console.log('PASS real PostgreSQL transactional notifications, privacy, least-privilege writer and rollback');
 }finally{
  receiver.stdin.end('\\q\n');
  if(!ended)receiver.kill();
  psql("DELETE FROM public.pilehead_rooms WHERE code='"+code+"';");
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
