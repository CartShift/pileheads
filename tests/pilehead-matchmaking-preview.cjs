'use strict';
const assert=require('node:assert/strict'),{Readable}=require('node:stream'),M=require('../scripts/matchmaking-api.cjs');
const id='4c0c6815-e56b-4e6f-a6e3-000000000001',offer='5c0c6815-e56b-4e6f-a6e3-000000000001',raw='a'.repeat(43),origin='https://preview.pileheads.test';
const e={PILEHEAD_MATCHMAKING_PREVIEW_ENABLED:'1',PILEHEAD_MATCHMAKING_SCHEMA_READY:'1',PILEHEAD_HISTORY_SHARED_DATABASE_READY:'1',PILEHEAD_ACCOUNT_SCHEMA_READY:'1',PILEHEAD_PLAYER_SCHEMA_READY:'1',PILEHEAD_ACCOUNT_ENABLED:'1',PILEHEAD_DATABASE_URL:'test',PILEHEAD_PLAYER_DATABASE_URL:'test',PILEHEAD_MATCHMAKING_PREVIEW_ORIGIN:origin,PILEHEAD_PLAYER_ORIGIN:origin,PILEHEAD_MATCHMAKING_PREVIEW_ACCOUNTS:id,PILEHEAD_MATCHMAKING_SEAT_KEYS:JSON.stringify({v1:'a'.repeat(43)}),PILEHEAD_MATCHMAKING_SEAT_KEY_VERSION:'v1'};
assert.equal(M.config({}).enabled,false);assert.equal(M.config(e).enabled,true);assert.equal(M.config({...e,VERCEL_ENV:'production'}).enabled,false);
assert.equal(M.config({...e,PILEHEAD_MATCHMAKING_PREVIEW_ORIGIN:'https://pileheads.com',PILEHEAD_PLAYER_ORIGIN:'https://pileheads.com'}).enabled,false);
assert.equal(M.config({...e,PILEHEAD_MATCHMAKING_PREVIEW_ACCOUNTS:''}).enabled,false);
const live={...e,VERCEL_ENV:'production',PILEHEAD_MATCHMAKING_PREVIEW_ORIGIN:'https://pileheads.com',PILEHEAD_PLAYER_ORIGIN:'https://pileheads.com',PILEHEAD_PLAYER_PRIVACY_URL:'https://pileheads.com/privacy',PILEHEAD_GOOGLE_CLIENT_ID:'test-client',PILEHEAD_GOOGLE_CLIENT_SECRET:'test-only-not-real-secret',PILEHEAD_ACCOUNT_FLOW_SECRET:'x'.repeat(48),PILEHEAD_ACCOUNT_LIVE_PILOT_ENABLED:'1',PILEHEAD_ACCOUNT_PILOT_EMAIL_HASHES:['a'.repeat(64)],PILEHEAD_MATCHMAKING_LIVE_PILOT_ENABLED:'1'};
assert.equal(M.config(live).enabled,true);assert.equal(M.config(live).live,true);
assert.equal(M.config({...live,PILEHEAD_MATCHMAKING_LIVE_PILOT_ENABLED:'0'}).enabled,false);
assert.equal(M.config({...live,PILEHEAD_ACCOUNT_PILOT_EMAIL_HASHES:[]}).enabled,false);
assert.equal(M.config({...live,PILEHEAD_MATCHMAKING_PREVIEW_ACCOUNTS:''}).enabled,false);
assert.equal(M.config({...live,PILEHEAD_MATCHMAKING_PREVIEW_ORIGIN:'https://www.pileheads.com',PILEHEAD_PLAYER_ORIGIN:'https://www.pileheads.com'}).enabled,false);
const publicEnv={...live,PILEHEAD_ACCOUNT_OPEN_REGISTRATION:'1',PILEHEAD_MATCHMAKING_PREVIEW_ACCOUNTS:'',PILEHEAD_MATCHMAKING_PUBLIC_ENABLED:'1',PILEHEAD_MATCHMAKING_MODERATION_ENABLED:'1',PILEHEAD_MATCHMAKING_MODERATION_SCHEMA_READY:'1'};
const publicConfig=M.config(publicEnv);assert.equal(publicConfig.enabled,true);assert.equal(publicConfig.publicAccess,true);
for(const flag of ['PILEHEAD_ACCOUNT_OPEN_REGISTRATION','PILEHEAD_MATCHMAKING_PUBLIC_ENABLED','PILEHEAD_MATCHMAKING_MODERATION_ENABLED','PILEHEAD_MATCHMAKING_MODERATION_SCHEMA_READY'])assert.equal(M.config({...publicEnv,[flag]:'0'}).enabled,false,flag);
assert.equal(M.config({...publicEnv,VERCEL_ENV:'preview'}).enabled,false);
for(const action of ['claim','assign','set-rating'])assert.equal(M.valid({action}),false);
assert.equal(M.valid({action:'join',accountId:id}),false);assert.equal(M.valid({action:'cancel',ticket:offer,offer}),false);
const Q=require('../scripts/matchmaking-queue.cjs').SQL;
const calls=[];let allowed=true;
assert.equal(M.config(e).moderation,false);
assert.equal(M.config({...e,PILEHEAD_MATCHMAKING_MODERATION_ENABLED:'1'}).moderation,false);
const safeConfig=M.config({...e,PILEHEAD_MATCHMAKING_MODERATION_ENABLED:'1',PILEHEAD_MATCHMAKING_MODERATION_SCHEMA_READY:'1'});assert.equal(safeConfig.moderation,true);
assert.equal(M.valid({action:'report',offer,reason:'free text'}),false);assert.equal(M.valid({action:'block',offer,accountId:id}),false);assert.equal(M.valid({action:'unblock',blockId:id}),true);
async function expiredJoinRecovery(){
 const calls=[];let attempts=0,cleared=false;
 const service=M.createService(async(sql,args)=>{
  calls.push(sql);
  if(sql===Q.join)return ++attempts===1?[]:[{ticket_id:offer}];
  if(sql===Q.status)return cleared?[]:[{expires_at:'2000-01-01T00:00:00Z'}];
  if(sql===Q.expireOwnWaiting)cleared=true;
  return [];
 },M.config(e));
 assert.deepEqual(await service.join(raw),{state:'idle'});
 assert.deepEqual(calls,[Q.expireOffers,Q.expireWaiting,Q.join,Q.status,Q.expireOwnOffer,Q.expireOwnWaiting,Q.join,Q.status]);
 let activeCalls=[];
 const active=M.createService(async(sql,args)=>{
  activeCalls.push(sql);
  if(sql===Q.status)return [{expires_at:'2099-01-01T00:00:00Z',offer_id:offer,room_code:'ASSIGN01'}];
  return [];
 },M.config(e));
 assert.equal((await active.join(raw)).state,'assigned');
 assert.ok(!activeCalls.includes(Q.expireOwnOffer)&&!activeCalls.includes(Q.expireOwnWaiting));
}
const service={authorize:async token=>token===raw&&allowed?id:null,quota:async()=>true,status:async()=>({state:'idle'}),tick:async()=>{calls.push('tick');return {state:'waiting'}},join:async()=>{calls.push('join');return {state:'waiting'}},accept:async(_,x)=>{calls.push(x);return {state:'assigned'}},cancel:async()=>({state:'idle'}),release:async()=>({state:'idle'}),recover:async()=>({code:'ASSIGN01',seat:0,session:'b'.repeat(43)})};
async function call(handler,{method='POST',input={action:'status'},cookie='__Host-pileheads_account='+raw,headers={}}={}){
 const req=Readable.from([JSON.stringify(input)]);Object.assign(req,{method,headers:{origin,'content-type':'application/json',cookie,...headers},body:input});
 const res={headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=JSON.parse(v)}};await handler(req,res);return res;
}
(async()=>{
 await expiredJoinRecovery();
 const outsider='6c0c6815-e56b-4e6f-a6e3-000000000001';
 const publicCalls=[];
 const query=async(sql,args)=>{publicCalls.push([sql,args]);if(sql.startsWith('SELECT account_id FROM'))return [{account_id:outsider}];if(sql===Q.status)return [{ticket_id:offer,expires_at:'2099-01-01T00:00:00Z'}];return []};
 const publicService=M.createService(query,publicConfig);
 assert.equal(await publicService.authorize(raw),outsider);
 assert.equal(await M.createService(query,M.config(e)).authorize(raw),null);
 await publicService.tick(raw);
 assert.ok(publicCalls.some(([sql,args])=>sql===Q.claim&&args.length===1));
 assert.equal((await call(M.createHandler(publicConfig,{...service,authorize:async()=>null}),{method:'GET'})).body.publicAccess,true);
 assert.equal((await call(M.createHandler(publicConfig,service),{method:'GET'})).body.publicAccess,true);
 const off=await call(M.createHandler({enabled:false},null),{method:'GET'});assert.deepEqual(off.body,{available:false});
 const h=M.createHandler(M.config(e),service);
 const read=await call(h,{method:'GET'});assert.equal(read.body.status.state,'idle');assert.ok(Number.isFinite(read.body.serverNow));assert.match(read.headers['Cache-Control'],/no-store/);assert.deepEqual(calls,[]);
 assert.equal((await call(h,{headers:{origin:'https://bad.test'}})).statusCode,403);
 assert.equal((await call(h,{cookie:'invalid'})).statusCode,401);
 assert.equal((await call(h,{input:{action:'assign',offer}})).statusCode,400);
 await call(h,{input:{action:'join'}});await call(h,{input:{action:'accept',offer}});assert.deepEqual(calls,['join',offer]);
 assert.equal((await call(h,{input:{action:'recover'}})).body.seat.seat,0);
 assert.equal((await call(h,{input:{action:'block',offer}})).statusCode,503);
 const safetyCalls=[];
 const safe=M.createHandler(safeConfig,{...service,moderation:{
  block:async(token,x)=>{safetyCalls.push([token===raw,x]);return true},
  report:async()=>false,
  listBlocks:async()=>({blocks:[{id,createdAt:'2026-11-29T00:00:00Z'}],next:null}),
  unblock:async()=>true
 }});
 assert.equal((await call(safe,{method:'GET'})).body.moderationAvailable,true);
 assert.equal((await call(safe,{input:{action:'block',offer}})).body.ok,true);
 assert.deepEqual(safetyCalls,[[true,offer]]);
 assert.equal((await call(safe,{input:{action:'report',offer,reason:'harassment'}})).statusCode,409);
 assert.equal((await call(safe,{input:{action:'list-blocks'}})).body.blocks[0].id,id);
 assert.equal((await call(safe,{input:{action:'unblock',blockId:id}})).body.ok,true);
 assert.equal((await call(safe,{input:{action:'block',offer},headers:{origin:'https://bad.test'}})).statusCode,403);
 allowed=false;assert.equal((await call(safe,{input:{action:'block',offer}})).statusCode,401);
 assert.equal((await call(h,{input:{action:'recover'}})).statusCode,401);
 console.log('PASS Quick Play preview API: production opt-in only, double allowlist, origin, private recovery, no direct worker command');
})().catch(e=>{console.error(e);process.exitCode=1});
