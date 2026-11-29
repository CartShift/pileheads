'use strict';
// Local-only transport benchmark: real WebSocket hub, synthetic in-memory API.
// No cloud endpoint, database, real credentials or paid dependencies.
const assert=require('node:assert/strict');
const http=require('node:http');
const {performance,monitorEventLoopDelay}=require('node:perf_hooks');
const {WebSocket}=require('ws');
const {attachRealtime}=require('./realtime-hub.cjs');
const {createRoomEventFeed}=require('./room-event-feed.cjs');

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function integer(value,fallback,min,max,label){
 const n=value===undefined?fallback:Number(value);
 if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid '+label);
 return n;
}
function parseArgs(args){
 if(args.length>5||!['poll','event'].includes(args[3]??'poll'))throw Error('Usage: node scripts/bench-realtime-local.cjs [players] [rounds] [seats] [poll|event] [roundIntervalMs]');
 return {players:integer(args[0],100,2,10000,'players'),rounds:integer(args[1],5,1,100,'rounds'),seats:integer(args[2],4,2,5,'seats'),mode:args[3]??'poll',roundIntervalMs:integer(args[4],0,0,30000,'round interval')};
}
function percentile(samples,p){
 if(!samples.length)return null;
 const sorted=samples.slice().sort((a,b)=>a-b);
 return Math.round(sorted[Math.ceil(sorted.length*p)-1]*10)/10;
}
async function until(predicate,timeout=20000){
 const deadline=performance.now()+timeout;
 while(!predicate()){
  if(performance.now()>deadline)throw Error('Timed out waiting for benchmark convergence');
  await wait(15);
 }
}
async function run({players,rounds,seats,mode='poll',roundIntervalMs=0}){
 const feed=mode==='event'?createRoomEventFeed():null;feed?.setHealthy(true);
 const rooms=new Map(),tokens=new Map(),peers=[],instances=[],latencies=[];
 const counts={auth:0,queries:0,roomChecks:0,maxBatch:0,invalidations:0,unexpectedPackets:0,errors:0};
 const loop=monitorEventLoopDelay({resolution:20});
 const baselineMemory=process.memoryUsage().rss,cpuStart=process.cpuUsage(),started=performance.now();
 let peakRss=baselineMemory;
 const api={
  async realtimeAuth(code,token){
   counts.auth++;
   const member=tokens.get(token),room=rooms.get(code);
   if(!member||member.code!==code||!room)throw Error('Invalid synthetic seat');
   return {code,seat:member.seat,revision:room.revision,reactions:[]};
  },
  async realtimeSnapshots(codes){
   counts.queries++;counts.roomChecks+=codes.length;counts.maxBatch=Math.max(counts.maxBatch,codes.length);
   return codes.flatMap(code=>rooms.has(code)?[{code,revision:rooms.get(code).revision,expired:false,reactions:[]}]:[]);
  }
 };
 async function hub(){
  const server=http.createServer((_req,res)=>{res.statusCode=404;res.end()});
  const realtime=attachRealtime(server,api,feed?{eventFeed:feed}:undefined);
  const instance={server,realtime,host:null,assigned:0};instances.push(instance);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  instance.host='127.0.0.1:'+server.address().port;
  return instance;
 }
 function connect(instance,code,token){
  const ws=new WebSocket('ws://'+instance.host+'/api/pilehead/live',{origin:'http://'+instance.host,handshakeTimeout:10000});
  const peer={ws,code,ready:false,revision:0,closed:false,latency:null};
  peers.push(peer);
  ws.on('error',()=>{counts.errors++});
  ws.on('close',()=>{peer.closed=true});
  ws.on('open',()=>ws.send(JSON.stringify({type:'auth',code,token})));
  ws.on('message',raw=>{
   let msg;try{msg=JSON.parse(raw.toString())}catch{counts.unexpectedPackets++;return}
   if(msg.type==='ready'){peer.ready=true;peer.revision=msg.revision;return}
   if(msg.type!=='invalidate'||!Number.isInteger(msg.revision)||Object.keys(msg).some(k=>!['type','revision','force'].includes(k))){counts.unexpectedPackets++;return}
   const r=rooms.get(code);
   if(msg.revision!==r.revision||msg.revision<=peer.revision){counts.unexpectedPackets++;return}
   peer.revision=msg.revision;peer.latency=performance.now()-r.committedAt;counts.invalidations++;
  });
 }
 loop.enable();
 try{
  let instance=await hub();
  // Keep each room on one hub to establish a lower-duplication baseline.
  // The existing two-hub correctness test covers split-room convergence.
  for(let offset=0;offset<players;offset+=seats){
   const count=Math.min(seats,players-offset);
   if(instance.assigned+count>200)instance=await hub();
   const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
   let value=offset,code='';for(let i=0;i<8;i++){code=alphabet[value%32]+code;value=Math.floor(value/32)}
   rooms.set(code,{revision:1,committedAt:0});
   for(let seat=0;seat<count;seat++){
    const token='synthetic-'+offset+'-'+seat;tokens.set(token,{code,seat});
    connect(instance,code,token);instance.assigned++;
   }
   if((offset+count)%100<count){await until(()=>peers.every(p=>p.ready||p.closed));assert.ok(peers.every(p=>p.ready&&!p.closed));peakRss=Math.max(peakRss,process.memoryUsage().rss)}
  }
  await until(()=>peers.every(p=>p.ready||p.closed));
  assert.ok(peers.every(p=>p.ready&&!p.closed),'every synthetic seat must authenticate');
  await until(()=>counts.roomChecks>=rooms.size);
  const before={...counts},measurementStarted=performance.now();
  for(let round=0;round<rounds;round++){
   const committedAt=performance.now();
   for(const [code,room] of rooms){room.revision++;room.committedAt=committedAt;feed?.receive(code)}
   // Commit exists outside the hub: no trusted direct push, use actual reconciliation.
   await until(()=>peers.every(p=>p.revision===round+2||p.closed));
   assert.ok(peers.every(p=>!p.closed&&p.revision===round+2));
   for(const peer of peers){assert.ok(Number.isFinite(peer.latency));latencies.push(peer.latency)}
   peakRss=Math.max(peakRss,process.memoryUsage().rss);
   if(roundIntervalMs)await wait(Math.max(0,roundIntervalMs-(performance.now()-committedAt)));
  }
  assert.equal(counts.invalidations,players*rounds,'exactly one invalidation per player per revision');
  assert.equal(counts.unexpectedPackets,0,'only seat-safe notification packets');
  assert.equal(counts.errors,0);
  assert.ok(counts.maxBatch<=100);
  const elapsedMs=performance.now()-started,cpu=process.cpuUsage(cpuStart);
  return {kind:'loopback real hub + synthetic in-memory API; not a production or PostgreSQL benchmark',mode,roundIntervalMs,measurementMs:Math.round(performance.now()-measurementStarted),players,rooms:rooms.size,hubs:instances.length,rounds,elapsedMs:Math.round(elapsedMs),authCalls:counts.auth,measurement:{queries:counts.queries-before.queries,roomChecks:counts.roomChecks-before.roomChecks,maxBatch:counts.maxBatch,invalidations:counts.invalidations},latencyMs:{p50:percentile(latencies,.5),p95:percentile(latencies,.95),p99:percentile(latencies,.99),max:percentile(latencies,1)},process:{rssStartMiB:Math.round(baselineMemory/2**20),rssSampledPeakMiB:Math.round(peakRss/2**20),cpuMs:Math.round((cpu.user+cpu.system)/1000),eventLoopP95Ms:Math.round(loop.percentile(95)/1e5)/10},errors:counts.errors};
 }finally{
  loop.disable();
  for(const p of peers)p.ws.terminate();
  for(const i of instances){
   i.realtime.shutdown();
   if(i.server.listening)await new Promise(resolve=>i.server.close(resolve));
  }
 }
}
if(require.main===module)run(parseArgs(process.argv.slice(2))).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={parseArgs,percentile,run};
