'use strict';
// Local-only transport benchmark: real WebSockets, mock database.
const http=require('node:http');
const {performance}=require('node:perf_hooks');
const {WebSocket}=require('ws');
const {attachRealtime}=require('./realtime-hub.cjs');
function option(name,defaultValue,max){
 const raw=process.argv.slice(2).find(arg=>arg.startsWith('--'+name+'='));
 const n=raw?Number(raw.split('=')[1]):defaultValue;
 if(!Number.isInteger(n)||n<1||n>max)throw Error('Invalid --'+name);
 return n;
}
const connections=option('connections',100,10000),hubCount=option('hubs',1,50),rounds=option('rounds',10,100);
if(connections<hubCount||Math.ceil(connections/hubCount)>200)throw Error('Use 1–200 connections per hub');
const signal=process.argv.includes('--signal');
const roomCount=Math.ceil(connections/5),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(n){let out='';for(let i=0;i<8;i++){out=alphabet[n%alphabet.length]+out;n=Math.floor(n/alphabet.length)}return out}
const states=new Map(Array.from({length:roomCount},(_,i)=>[code(i),1]));
const api={
 async realtimeAuth(room,token){
  const seat=Number(token);
  if(!states.has(room)||!Number.isInteger(seat)||seat<0||seat>4)throw Error('Invalid synthetic seat');
  return {code:room,seat,revision:states.get(room),reactions:[]};
 },
 async realtimeSnapshots(codes){return codes.map(code=>({code,revision:states.get(code),expired:!states.has(code),reactions:[]}))}
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate,timeout=10000){const end=performance.now()+timeout;while(!predicate()){if(performance.now()>end)throw Error('Timed out waiting for benchmark delivery');await sleep(10)}}
function percentile(values,p){const sorted=[...values].sort((a,b)=>a-b);return sorted.length?Math.round(sorted[Math.ceil(sorted.length*p)-1]*100)/100:null}
async function run(){
 const hubs=[],peers=[],direct=[],reconciled=[];
 try{
  for(let i=0;i<hubCount;i++){
   const server=http.createServer((_req,res)=>res.end());
   const hub=attachRealtime(server,api);
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
   hubs.push({server,hub,host:'127.0.0.1:'+server.address().port});
  }
  for(let i=0;i<connections;i++){
   const instance=i%hubCount,room=code(Math.floor(i/5)),host=hubs[instance].host;
   const ws=new WebSocket('ws://'+host+'/api/pilehead/live',{origin:'http://'+host});
   const peer={ws,instance,room,ready:false,received:0,revision:0,at:0};peers.push(peer);
   ws.on('error',()=>{});
   ws.on('open',()=>ws.send(JSON.stringify({type:'auth',code:room,token:String(i%5)})));
   ws.on('message',bytes=>{
    const packet=JSON.parse(bytes.toString());
    if(packet.type==='ready'){peer.ready=true;peer.revision=packet.revision}
    if(packet.type==='invalidate'){peer.received++;peer.revision=packet.revision;peer.at=performance.now()}
   });
   // Avoid overwhelming the operating system with simultaneous handshakes.
   if((i+1)%100===0)await until(()=>peers.every(p=>p.ready));
  }
  await until(()=>peers.every(p=>p.ready));
  const owners=new Map();for(const peer of peers)if(!owners.has(peer.room))owners.set(peer.room,peer.instance);
  for(let round=0;round<rounds;round++){
   const revision=round+2,started=performance.now();
   for(const room of states.keys()){
    states.set(room,revision);hubs[owners.get(room)].hub.pushRevision(room,revision);
    // Simulates receipt of a server-side database wakeup; no real NOTIFY network.
    if(signal)for(const instance of hubs)instance.hub.signalRoom(room);
   }
   await until(()=>peers.every(p=>p.revision===revision));
   for(const peer of peers)(peer.instance===owners.get(peer.room)?direct:reconciled).push(peer.at-started);
  }
  const deliveries=peers.reduce((sum,p)=>sum+p.received,0);
  if(deliveries!==connections*rounds)throw Error('Unexpected duplicate or missing invalidations: '+deliveries);
  const summary=values=>({samples:values.length,p50Ms:percentile(values,.5),p95Ms:percentile(values,.95),p99Ms:percentile(values,.99)});
  console.log(JSON.stringify({synthetic:true,signal,connections,hubCount,roomCount,rounds,deliveries,direct:summary(direct),crossHub:summary(reconciled),hubs:hubs.map(x=>x.hub.getStats())},null,2));
 }finally{
  for(const p of peers)p.ws.terminate();
  await Promise.all(hubs.map(({server,hub})=>{hub.shutdown();return new Promise(resolve=>server.close(resolve))}));
 }
}
run().catch(error=>{console.error(error.message);process.exitCode=1});
