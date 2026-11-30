"use strict";
const crypto=require("node:crypto");
const {emailAddress}=require("../scripts/growth-core.cjs");
const {DECK_URL}=require("./marketing-attribution.cjs");
const ORIGIN="https://pileheads.com";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const hash=v=>crypto.createHash("sha256").update(v).digest("hex");
const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const brandSender=v=>typeof v==="string"&&emailAddress(v)===v&&/^[a-z0-9._+-]+@(?:[a-z0-9-]+\.)*pileheads\.com$/.test(v);
const noticeValid=v=>typeof v==="string"&&/^[a-zA-Z0-9._-]{1,40}$/.test(v);
function signingKey(secret){
 if(typeof secret!=="string"||!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret))return null;
 const encoded=secret.slice(6),key=Buffer.from(encoded,"base64");
 return key.length>=16&&key.toString("base64").replace(/=+$/,"")===encoded.replace(/=+$/,"")?key:null;
}
function schemaReady(env){return env.PILEHEAD_MARKETING_DELIVERY_SCHEMA_READY==="1"&&!!env.PILEHEAD_GROWTH_DATABASE_URL;}
function emailConfigured(env){
 return schemaReady(env)&&env.VERCEL_ENV==="production"&&env.PILEHEAD_MARKETING_SCHEMA_READY==="1"&&env.PILEHEAD_MARKETING_WORKSPACE_ENABLED==="1"&&env.PILEHEAD_MARKETING_LIVE_ENABLED==="1"&&env.PILEHEAD_MARKETING_PROVIDER_APPROVED==="1"&&
  (env.PILEHEAD_GROWTH_ORIGIN||ORIGIN)===ORIGIN&&env.PILEHEAD_GROWTH_PRIVACY_URL===ORIGIN+"/privacy"&&noticeValid(env.PILEHEAD_GROWTH_NOTICE_VERSION)&&
  brandSender(env.PILEHEAD_MARKETING_FROM)&&env.PILEHEAD_MARKETING_FROM!==env.PILEHEAD_WAITLIST_FROM&&typeof env.RESEND_API_KEY==="string"&&env.RESEND_API_KEY.length>0&&!!signingKey(env.PILEHEAD_MARKETING_WEBHOOK_SECRET);
}
function bufferChannels(env){
 if(env.PILEHEAD_MARKETING_BUFFER_ENABLED!=="1"||env.PILEHEAD_MARKETING_BUFFER_APPROVED!=="1"||!schemaReady(env)||env.VERCEL_ENV!=="production"||typeof env.PILEHEAD_MARKETING_BUFFER_KEY!=="string"||!env.PILEHEAD_MARKETING_BUFFER_KEY)return {};
 try{
  const c=JSON.parse(env.PILEHEAD_MARKETING_BUFFER_CHANNELS||"{}");
  if(!c||Array.isArray(c)||typeof c!=="object"||Object.keys(c).length>3)return {};
  const out={};
  for(const [k,v] of Object.entries(c)){
   if(!["instagram","tiktok","youtube","community","creator"].includes(k)||typeof v!=="string"||!/^[a-f0-9]{24}$/.test(v))return {};
   out[k]=v;
  }
  return out;
 }catch{return {}}
}
function verifyWebhook(raw,headers,secret,now=Date.now()){
 const key=signingKey(secret),id=headers["svix-id"],stamp=headers["svix-timestamp"],signature=headers["svix-signature"];
 if(!key||!Buffer.isBuffer(raw)||raw.length>65536||typeof id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||typeof stamp!=="string"||!/^\d{10}$/.test(stamp)||Math.abs(Math.floor(now/1000)-Number(stamp))>300||typeof signature!=="string"||signature.length>2048)return false;
 const expected=crypto.createHmac("sha256",key).update(id+"."+stamp+".").update(raw).digest();
 return signature.split(" ").some(s=>{
  if(!/^v1,[A-Za-z0-9+/]+={0,2}$/.test(s))return false;
  const actual=Buffer.from(s.slice(3),"base64");
  return actual.length===expected.length&&crypto.timingSafeEqual(actual,expected);
 });
}
function emailPayload(env,row,unsubscribe){
 if(!brandSender(env.PILEHEAD_MARKETING_FROM)||!uuid(row.id)||emailAddress(row.email)!==row.email||!token(unsubscribe)||typeof row.title!=="string"||!row.title.length||row.title.length>100||/[\r\n]/.test(row.title)||typeof row.content!=="string"||!row.content.length||row.content.length>1600)throw Error("invalid_payload");
 const visible=ORIGIN+"/deck-updates#campaign_unsubscribe="+unsubscribe;
 const oneClick=ORIGIN+"/api/marketing?action=unsubscribe&token="+unsubscribe;
 return {from:env.PILEHEAD_MARKETING_FROM,to:[row.email],subject:row.title,
  text:row.content+"\n\nExplore the deck: "+DECK_URL+"\n\nYou requested physical PILEHEADS deck updates. Unsubscribe: "+visible+"\nPrivacy: "+ORIGIN+"/privacy\nPublisher details: "+ORIGIN+"/impressum",
  headers:{"List-Unsubscribe":"<"+oneClick+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}};
}
// Unknown outcomes never automatically retry. Stable provider idempotency
// keys support later explicit reconciliation, not an unsafe blind resend.
async function sendEmail(env,row,unsubscribe,fetcher=fetch){
 const payload=emailPayload(env,row,unsubscribe);
 try{
  const r=await fetcher("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(8000),headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.RESEND_API_KEY,"Idempotency-Key":"pileheads-deck/"+row.id},body:JSON.stringify(payload)});
  if(!r.ok)return {state:r.status>=400&&r.status<500&&![408,409,429].includes(r.status)?"rejected":"unknown"};
  const data=await r.json();return uuid(data?.id)?{state:"accepted",providerId:data.id}:{state:"unknown"};
 }catch{return {state:"unknown"}}
}
const BUFFER_MUTATION="mutation CreatePileheadsDraft($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }";
async function createBufferDraft(env,channel,text,fetcher=fetch){
 if(!/^[a-f0-9]{24}$/.test(channel)||typeof text!=="string"||text.length<1||text.length>2200)throw Error("invalid_payload");
 try{
  const r=await fetcher("https://api.buffer.com",{method:"POST",signal:AbortSignal.timeout(8000),headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.PILEHEAD_MARKETING_BUFFER_KEY},body:JSON.stringify({query:BUFFER_MUTATION,variables:{input:{channelId:channel,text,assets:[],needsApproval:false,schedulingType:"automatic",mode:"addToQueue",saveToDraft:true}}})});
  if(!r.ok)return {state:r.status>=400&&r.status<500&&![408,409,429].includes(r.status)?"rejected":"unknown"};
  const data=await r.json(),id=data?.data?.createPost?.post?.id;
  if(typeof id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(id))return {state:"draft_created",providerId:id};
  return {state:typeof data?.data?.createPost?.message==="string"?"rejected":"unknown"};
 }catch{return {state:"unknown"}}
}
module.exports={ORIGIN,uuid,hash,token,brandSender,noticeValid,schemaReady,emailConfigured,bufferChannels,verifyWebhook,emailPayload,sendEmail,createBufferDraft};
