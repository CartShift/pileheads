'use strict';
const crypto=require('node:crypto');
const {digest}=require('./account-store.cjs');
const SQL={
 action:'SELECT public.pileheads_push_subscription_action($1::text,$2::text,$3::text,$4::text,$5::text,$6::text) AS result',
 claim:'SELECT * FROM public.pileheads_claim_challenge_push($1::text,$2::uuid,$3::text,$4::text)',
 drop:'SELECT public.pileheads_drop_expired_push($1::uuid,$2::text,$3::text)'
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE=/^[A-HJ-NP-Z2-9]{8}$/;
function endpoint(value){
 if(typeof value!=='string'||value.length>700||value.length<20||/[\s\u0000-\u001f\u007f]/.test(value))return false;
 try{
  const u=new URL(value),h=u.hostname;
  if(u.href!==value||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.pathname==='/')return false;
  // Explicit browser-provider allowlist. Never fetch arbitrary hosts or follow redirects.
  if(h==='fcm.googleapis.com')return /^\/(fcm\/send|wp)\/.+/.test(u.pathname);
  if(h==='updates.push.services.mozilla.com'||h==='push.services.mozilla.com')return /^\/wpush\/v[12]\/.+/.test(u.pathname);
  if(h==='web.push.apple.com')return true;
  return h.endsWith('.notify.windows.com')&&h.length>='.notify.windows.com'.length+1;
 }catch{return false}
}
function bytes(value,length){
 if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))return null;
 const b=Buffer.from(value,'base64url');
 return b.length===length&&b.toString('base64url')===value?b:null;
}
function validKeys(p256dh,auth){
 const p=bytes(p256dh,65);
 if(!p||p[0]!==4||!bytes(auth,16))return false;
 try{crypto.ECDH.convertKey(p,'prime256v1');return true}catch{return false}
}
function validAction(b){
 if(!b||typeof b!=='object'||Array.isArray(b))return false;
 const n=Object.keys(b).length;
 if(b.action==='push-status')return n===1||(n===2&&endpoint(b.endpoint));
 if(b.action==='push-disable')return n===1;
 return b.action==='push-enable'&&n===4&&endpoint(b.endpoint)&&validKeys(b.p256dh,b.auth);
}
// Domain-separated key derived from existing server-only master secret; no new
// operational secret. Rotation invalidates old subscriptions until explicit re-enable.
function vapid(secret){
 if(typeof secret!=='string'||secret.length<32)return null;
 for(let i=0;i<8;i++){
  const candidate=Buffer.from(crypto.hkdfSync('sha256',Buffer.from(secret),Buffer.from('pileheads-web-push-v1'),Buffer.from('vapid-p256-key:'+i),32));
  try{const e=crypto.createECDH('prime256v1');e.setPrivateKey(candidate);return {subject:'https://pileheads.com',privateKey:candidate.toString('base64url'),publicKey:e.getPublicKey().toString('base64url')}}catch{}
 }
 return null;
}
function createPush(query,env,{makeRequest=(sub,payload,options)=>require('web-push').generateRequestDetails(sub,payload,options),send=fetch}={}){
 const keys=vapid(env.PILEHEAD_ACCOUNT_FLOW_SECRET);
 return {
  available:Boolean(keys),
  async action(raw,b){
   const key=digest(raw);
   if(!key||!keys||!validAction(b))return {ok:false};
   const [row]=await query(SQL.action,[key,b.action.slice(5),b.endpoint??null,b.p256dh??null,b.auth??null,keys.publicKey]);
   if(row?.result?.ok!==true)return {ok:false};
   return {ok:true,registered:row.result.registered===true,...(b.action==='push-disable'?{}:{publicKey:keys.publicKey})};
  },
  async challenge(raw,b){
   const key=digest(raw);
   if(!key||!keys||!UUID.test(b?.id||'')||!CODE.test(b?.code||''))return;
   const rows=await query(SQL.claim,[key,b.id,b.code,keys.publicKey]);
   const payload=JSON.stringify({version:1,kind:'challenge',rivalId:b.id.toLowerCase()});
   const topic=crypto.createHash('sha256').update(b.id.toLowerCase()).digest('base64url').slice(0,32);
   await Promise.allSettled(rows.slice(0,5).map(async row=>{
    const ttl=Math.min(300,Number(row.ttl));
    if(!endpoint(row.endpoint)||!validKeys(row.p256dh,row.auth)||!Number.isSafeInteger(ttl)||ttl<1)return;
    const details=makeRequest({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}},payload,{vapidDetails:keys,TTL:ttl,urgency:'high',topic});
    if(details.endpoint!==row.endpoint||!endpoint(details.endpoint)||details.method!=='POST')return;
    const res=await send(details.endpoint,{method:'POST',headers:details.headers,body:details.body,redirect:'error',signal:AbortSignal.timeout(2500)});
    if(res.body)await res.body.cancel().catch(()=>{});
    if(res.status===404||res.status===410)await query(SQL.drop,[row.id,row.endpoint,keys.publicKey]);
   }));
  }
 };
}
module.exports={SQL,endpoint,validKeys,validAction,vapid,createPush};
