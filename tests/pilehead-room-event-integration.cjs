'use strict';
// Local real-WebSocket integration; synthetic database and trusted feed only.
const assert=require('node:assert/strict');
const http=require('node:http');
const {performance}=require('node:perf_hooks');
const {WebSocket}=require('ws');
const {attachRealtime}=require('../scripts/realtime-hub.cjs');
const {createRoomEventFeed}=require('../scripts/room-event-feed.cjs');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate,timeout=6000){
 const end=performance.now()+timeout;
 while(!predicate()){if(performance.now()>end)throw Error('event integration timed out');await wait(15)}
}
async function run(){
 const feed=createRoomEventFeed(),code='ABCDEFGH',other='ABCDEFGJ';
 let revision=1,reads=0;
 const api={
  async realtimeAuth(room,token){assert.equal(room,code);if(!['synthetic-a','synthetic-b'].includes(token))throw Error('bad seat');return {code,seat:token==='synthetic-a'?0:1,revision,reactions:[]}},
  async realtimeSnapshots(codes){reads++;assert.deepEqual(codes,[code]);return [{code,revision,expired:false,reactions:[]}]}
 };
 const instances=[],peers=[];
 async function connect(token){
  const server=http.createServer((_req,res)=>res.end());
  const hub=attachRealtime(server,api,{eventFeed:feed});instances.push({server,hub});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='127.0.0.1:'+server.address().port;
  const ws=new WebSocket('ws://'+host+'/api/pilehead/live',{origin:'http://'+host}),packets=[];
  peers.push({ws,packets});
  ws.on('error',()=>{});
  ws.on('message',raw=>packets.push(JSON.parse(raw.toString())));
  ws.on('open',()=>ws.send(JSON.stringify({type:'auth',code,token})));
 }
 const seen=rev=>peers.every(p=>p.packets.some(m=>m.type==='invalidate'&&m.revision===rev));
 try{
  feed.setHealthy(true);
  await connect('synthetic-a');await connect('synthetic-b');
  await until(()=>peers.every(p=>p.packets.some(m=>m.type==='ready'))&&reads>=2);
  // An unrelated room or fabricated client hint cannot publish a revision.
  feed.receive(other);
  peers[0].ws.send(JSON.stringify({type:'sync-hint',revision:999999}));
  await wait(100);
  assert.ok(peers.every(p=>p.packets.every(m=>m.type!=='invalidate')));
  revision=2;feed.receive(code);feed.receive(code);
  await until(()=>seen(2));
  assert.ok(peers.every(p=>p.packets.filter(m=>m.type==='invalidate'&&m.revision===2).length===1));
  assert.ok(peers.every(p=>p.packets.filter(m=>m.type==='invalidate').every(m=>Object.keys(m).sort().join(',')==='force,revision,type')));
  revision=3;feed.setHealthy(false);
  await until(()=>seen(3));
  // With the feed unavailable, a later commit must still converge via normal polling.
  revision=4;
  await until(()=>seen(4));
  console.log('PASS local real-WebSocket trusted event convergence and polling fallback');
 }finally{
  for(const p of peers)p.ws.terminate();
  for(const i of instances){i.hub.shutdown();if(i.server.listening)await new Promise(resolve=>i.server.close(resolve))}
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
