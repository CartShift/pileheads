'use strict';
const CHANNEL='pilehead_room_changed_v1';
const ROOM=/^[A-HJ-NP-Z2-9]{8}$/;
// Dependency injection keeps lifecycle tests independent of Neon and networking.
function startRoomListener({url,onRoom,onReady,createClient,log=console.warn,retryMs=1000,maxRetryMs=30000}){
 if(!url)return{stop(){}};
 let parsed;
 try{parsed=new URL(url);if(!['postgres:','postgresql:'].includes(parsed.protocol)||parsed.hostname.includes('-pooler'))throw Error('direct required');}
 catch{log('PILEHEADS realtime listener requires a direct PostgreSQL URL');return{stop(){}}}
 const make=createClient||(()=>new (require('@neondatabase/serverless').Client)({connectionString:url,connectionTimeoutMillis:10000}));
 let stopped=false,client=null,timer=null,delay=retryMs;
 function close(c){try{Promise.resolve(c.end()).catch(()=>{})}catch{}}
 function retry(c){
  if(stopped||c!==client)return;
  client=null;close(c);
  log('PILEHEADS realtime listener disconnected; polling remains active');
  timer=setTimeout(()=>{timer=null;void connect()},delay);timer.unref?.();
  delay=Math.min(maxRetryMs,delay*2);
 }
 async function connect(){
  if(stopped)return;
  let c;
  try{c=make()}catch{
   log('PILEHEADS realtime listener unavailable; polling remains active');
   timer=setTimeout(()=>{timer=null;void connect()},delay);timer.unref?.();
   delay=Math.min(maxRetryMs,delay*2);return;
  }
  client=c;
  let ready=false;
  c.on('error',()=>retry(c));c.on('end',()=>retry(c));
  c.on('notification',message=>{
   if(!stopped&&client===c&&ready&&message.channel===CHANNEL&&typeof message.payload==='string'&&ROOM.test(message.payload))onRoom(message.payload);
  });
  try{
   await c.connect();if(stopped||client!==c)return;
   await c.query('LISTEN '+CHANNEL);if(stopped||client!==c)return;
   ready=true;delay=retryMs;onReady();
  }catch{retry(c)}
 }
 void connect();
 return{stop(){stopped=true;if(timer)clearTimeout(timer);const c=client;client=null;if(c)close(c)}};
}
module.exports={startRoomListener,CHANNEL};
