'use strict';
// Optional, process-local adapter for trusted commit notifications. No network
// connection is created here; the owner supplies a dedicated LISTEN session.
const CHANNEL='pileheads_room_changed';
const validCode=code=>typeof code==='string'&&/^[A-HJ-NP-Z2-9]{8}$/.test(code);
function createRoomEventFeed(){
 const subscribers=new Set();let healthy=false;
 function invoke(fn,value){try{fn?.(value)}catch{/* a subscriber cannot break the feed */}}
 function setHealthy(value){
  const next=value===true;if(next===healthy)return;
  healthy=next;for(const s of [...subscribers])invoke(s.onHealth,healthy);
 }
 function receive(code){
  if(!healthy||!validCode(code))return false;
  for(const s of [...subscribers])invoke(s.onRoom,code);
  return true;
 }
 function subscribe(s){
  subscribers.add(s);invoke(s.onHealth,healthy);
  return ()=>subscribers.delete(s);
 }
 return {subscribe,setHealthy,receive};
}
// Caller owns a direct, dedicated connected PostgreSQL client, not a pooled
// transaction or HTTP client. Errors disable event mode; caller must replace
// the failed session before reattaching. No background reconnect or billing.
async function attachPostgresListener(client,feed){
 let closed=false;
 const lost=()=>{closed=true;feed.setHealthy(false)};
 const notification=msg=>{if(!closed&&msg.channel===CHANNEL)feed.receive(msg.payload)};
 client.on('notification',notification);client.on('error',lost);client.on('end',lost);
 try{
  await client.query('LISTEN '+CHANNEL);
  if(closed)throw Error('LISTEN session lost');
  feed.setHealthy(true);
 }catch(error){
  lost();client.removeListener('notification',notification);client.removeListener('error',lost);client.removeListener('end',lost);throw error;
 }
 return async function detach(){
  const canUnlisten=!closed;lost();
  try{if(canUnlisten)await client.query('UNLISTEN '+CHANNEL)}finally{
   client.removeListener('notification',notification);client.removeListener('error',lost);client.removeListener('end',lost);
  }
 };
}
module.exports={CHANNEL,createRoomEventFeed,attachPostgresListener};
