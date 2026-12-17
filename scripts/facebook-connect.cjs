'use strict';
// Optional discovery for an already authenticated PILEHEADS player. Never
// authenticates a PILEHEADS account from a Facebook email or browser token.
const crypto=require('node:crypto');
const {digest}=require('./account-store.cjs');
const {safeEqual}=require('./google-oidc.cjs');
const ID=/^[0-9]{1,32}$/;
const FLOW='__Host-pileheads_fb_flow',RESULT='__Host-pileheads_fb_result',SESSION='__Host-pileheads_account';
const signed=(secret,value)=>{const body=Buffer.from(JSON.stringify(value)).toString('base64url');return body+'.'+crypto.createHmac('sha256',secret).update(body).digest('base64url')};
function read(secret,value){try{if(typeof value!=='string'||value.length>3500)return null;const [body,signature,...rest]=value.split('.');if(rest.length||!safeEqual(value,signed(secret,JSON.parse(Buffer.from(body,'base64url').toString()))))return null;return JSON.parse(Buffer.from(body,'base64url').toString())}catch{return null}}
function cookie(req,name){const all=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));return all.length===1?all[0].slice(name.length+1):null}
function set(res,name,value,age){const existing=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',[...([].concat(existing||[])),`${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`])}
const hashId=(secret,id)=>crypto.createHmac('sha256',secret).update('facebook-discovery:'+id).digest('hex');
function config(env,account){
 const {PILEHEAD_FACEBOOK_APP_ID:id,PILEHEAD_FACEBOOK_APP_SECRET:secret,PILEHEAD_FACEBOOK_DISCOVERY_SECRET:key,PILEHEAD_FACEBOOK_GRAPH_VERSION:version}=env;
 return {id,secret,key,version,origin:account.origin,enabled:account.enabled&&account.openRegistration&&env.PILEHEAD_FACEBOOK_DISCOVERY_ENABLED==='1'&&env.PILEHEAD_FACEBOOK_REVIEWED==='1'&&ID.test(id||'')&&typeof secret==='string'&&secret.length>=16&&typeof key==='string'&&key.length>=32&&/^v\d{1,2}\.0$/.test(version||'')};
}
function authorize(c,state){return `https://www.facebook.com/${c.version}/dialog/oauth?`+new URLSearchParams({client_id:c.id,redirect_uri:c.origin+'/api/account/facebook',response_type:'code',scope:'public_profile,user_friends',state});}
async function graph(c,path,params,token,request){const url=new URL(`https://graph.facebook.com/${c.version}/${path}`);url.search=new URLSearchParams(params);const response=await request(url,{headers:token?{Authorization:'Bearer '+token}:{},redirect:'error',signal:AbortSignal.timeout(8000),cache:'no-store'});if(!response.ok)throw Error('Facebook unavailable');return response.json()}
async function exchange(c,code,request=fetch){
 const issued=await graph(c,'oauth/access_token',{client_id:c.id,client_secret:c.secret,redirect_uri:c.origin+'/api/account/facebook',code},null,request);
 const token=issued.access_token;if(typeof token!=='string'||token.length>4096)throw Error('Invalid token');
 const debug=(await graph(c,'debug_token',{input_token:token},c.id+'|'+c.secret,request)).data;
 if(debug?.is_valid!==true||debug.app_id!==c.id||!ID.test(debug.user_id||'')||!Array.isArray(debug.scopes)||!debug.scopes.includes('user_friends')||!Number.isFinite(debug.expires_at)||debug.expires_at<=Date.now()/1000)throw Error('Permission not granted');
 const proof=crypto.createHmac('sha256',c.secret).update(token).digest('hex');
 const result=await graph(c,'me/friends',{fields:'id',limit:'100',appsecret_proof:proof},token,request);
 if(!Array.isArray(result.data))throw Error('Invalid friends');
 return {subject:debug.user_id,friends:[...new Set(result.data.map(x=>x.id).filter(x=>typeof x==='string'&&ID.test(x)))].slice(0,100)};
}
const actor='SELECT account_id FROM pileheads_account_sessions WHERE token_hash=$1 AND expires_at>now()';
const SQL={ready:"SELECT to_regclass('public.pileheads_facebook_connections') IS NOT NULL AND to_regclass('public.pileheads_match_blocks') IS NOT NULL AS ready",status:`SELECT 1 FROM pileheads_facebook_connections f JOIN (${actor}) actor ON f.account_id=actor.account_id`,link:`INSERT INTO pileheads_facebook_connections(account_id,subject_hash) SELECT account_id,$2 FROM (${actor}) actor ON CONFLICT(account_id) DO UPDATE SET subject_hash=EXCLUDED.subject_hash RETURNING 1`,unlink:`DELETE FROM pileheads_facebook_connections f USING (${actor}) actor WHERE f.account_id=actor.account_id`,matches:'SELECT * FROM public.pileheads_facebook_matches($1::text,$2::text[])'};
function handler({c,query,exchangeIdentity=exchange,now=Date.now}){return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const reply=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
 const redirect=result=>{res.statusCode=303;res.setHeader('Location','/profile?facebook='+result);res.end()};
 const key=digest(cookie(req,SESSION));const url=new URL(req.url,c.origin||'https://pileheads.com');const callback=req.method==='GET'&&(url.searchParams.has('state')||url.searchParams.has('code')||url.searchParams.has('error'));
 try{
  if(!c.enabled||!key||!(await query(SQL.ready,[]))[0]?.ready)return callback?redirect('unavailable'):reply(200,{available:false});
  if(!(await query(actor,[key]))[0])return callback?redirect('unavailable'):reply(401,{available:false});
  if(callback){const flow=read(c.key,cookie(req,FLOW));set(res,FLOW,'',0);set(res,RESULT,'',0);const code=url.searchParams.get('code');if(!flow||flow.session!==key||flow.until<now()||!safeEqual(flow.state,url.searchParams.get('state'))||url.searchParams.getAll('state').length!==1||url.searchParams.getAll('code').length!==1||url.searchParams.has('error')||!code||code.length>2048)return redirect('failed');
   const identity=await exchangeIdentity(c,code);if(!ID.test(identity.subject))return redirect('failed');
   const [linked]=await query(SQL.link,[key,hashId(c.key,identity.subject)]);if(!linked)return redirect('failed');
   const matches=await query(SQL.matches,[key,identity.friends.map(id=>hashId(c.key,id))]);
   set(res,RESULT,signed(c.key,{session:key,until:now()+600000,hashes:matches.map(x=>x.subject_hash)}),600);return redirect('connected');
  }
  if(req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return reply(403,{ok:false});
  if(req.method==='GET'){
   const [linked]=await query(SQL.status,[key]);const result=read(c.key,cookie(req,RESULT));const matches=linked&&result?.session===key&&result.until>now()&&Array.isArray(result.hashes)?await query(SQL.matches,[key,result.hashes]):[];
   return reply(200,{available:true,connected:!!linked,discovered:!!(linked&&result?.session===key&&result.until>now()),names:matches.map(x=>x.display_name)});
  }
  if(req.method!=='POST'||req.headers.origin!==c.origin)return reply(403,{ok:false});
  if(String(req.headers['content-type']||'').split(';')[0]!=='application/json'||Number(req.headers['content-length'])>256)return reply(400,{ok:false});
  let body=req.body;if(body===undefined){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>256)return reply(413,{ok:false})}body=raw}if(typeof body==='string')body=JSON.parse(body);if(!body||Object.keys(body).length!==1)return reply(400,{ok:false});
  if(body.action==='unlink'){await query(SQL.unlink,[key]);set(res,FLOW,'',0);set(res,RESULT,'',0);return reply(200,{ok:true})}
  if(body.action!=='connect')return reply(400,{ok:false});
  const state=crypto.randomBytes(32).toString('base64url');set(res,FLOW,signed(c.key,{session:key,state,until:now()+600000}),600);return reply(200,{url:authorize(c,state)});
 }catch{return callback?redirect('failed'):reply(503,{available:false,ok:false})}
}}
module.exports={config,authorize,exchange,handler,SQL,hashId,signed,read};
