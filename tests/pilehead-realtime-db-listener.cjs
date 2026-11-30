'use strict';
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {startRoomListener,CHANNEL}=require('../scripts/realtime-db-listener.cjs');
const Poll=require('../scripts/realtime-poll-policy.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const p=Poll.createPoll(0);assert.equal(Poll.takeDue(p,0),true);
 Poll.signal(p,100);assert.equal(Poll.takeDue(p,249),false);assert.equal(Poll.takeDue(p,250),true);
 Poll.failed(p,300);Poll.signal(p,350);assert.equal(Poll.takeDue(p,2799),false);assert.equal(Poll.takeDue(p,2800),true);
 const clients=[],rooms=[];let ready=0;
 class Fake extends EventEmitter{
  async connect(){}
  async query(sql){assert.equal(sql,'LISTEN '+CHANNEL)}
  async end(){this.closed=true;this.emit('end')}
 }
 const opts={onRoom:c=>rooms.push(c),onReady:()=>ready++,createClient:()=>{const c=new Fake();clients.push(c);return c},log:()=>{},retryMs:5,maxRetryMs:10};
 startRoomListener({...opts,url:''}).stop();
 startRoomListener({...opts,url:'postgres://host-pooler.example/db'}).stop();
 assert.equal(clients.length,0);
 const listener=startRoomListener({...opts,url:'postgres://host.example/db'});
 try{
  await delay(1);assert.equal(ready,1);
  const c=clients[0];c.emit('notification',{channel:CHANNEL,payload:'ABCDEFGH'});
  c.emit('notification',{channel:CHANNEL,payload:'invalid'});
  c.emit('notification',{channel:'wrong',payload:'ABCDEFGH'});
  assert.deepEqual(rooms,['ABCDEFGH']);
  c.emit('error',Error('synthetic'));await delay(30);
  assert.equal(clients.length,2);assert.equal(ready,2);assert.equal(c.closed,true);
  c.emit('notification',{channel:CHANNEL,payload:'ABCDEFGH'});assert.equal(rooms.length,1);
  clients[1].emit('notification',{channel:CHANNEL,payload:'ABCDEFGH'});assert.equal(rooms.length,2);
 }finally{listener.stop()}
 await delay(20);assert.equal(clients.length,2);assert.equal(clients[1].closed,true);
 console.log('PASS optional database listener, reconnect, filtering, shutdown and bounded wake policy');
}
run().catch(e=>{console.error(e);process.exitCode=1});
