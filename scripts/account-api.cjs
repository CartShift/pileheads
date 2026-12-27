'use strict';
const {limiter,cookieToken:guestToken}=require('../api/player.js');
const {createAccountStore,publicAccount,preferences}=require('./account-store.cjs');
const OIDC=require('./google-oidc.cjs');
const Runtime=require('./runtime-config.cjs');
const PrivateHistory=require('./private-history.cjs');
const Progression=require('./player-progression.cjs');
const Friends=require('./player-friends.cjs');
const TableFriends=require('./table-friends.cjs');
const Rivalries=require('./player-rivalries.cjs');
const ExtendedRivalries=require('./player-rivalries-extended.cjs');
const Push=require('./challenge-push.cjs');
const Clubs=require('./player-clubs.cjs');
const Owner=require('./owner-redemption.cjs');
const Admin=require('./admin-auth.cjs');
const SESSION='__Host-pileheads_account',FLOW='__Host-pileheads_oauth',TTL=30*86400;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
function cookie(header,name){
 if(typeof header!=='string'||header.length>8192)return null;
 const values=header.split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));
 return values.length===1?values[0].slice(name.length+1):null;
}
function setCookie(res,name,value,age){
 const next=name+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
 const existing=res.getHeader('Set-Cookie');
 res.setHeader('Set-Cookie',existing?[].concat(existing,next):next);
}
function headers(res){res.setHeader('Cache-Control','no-store, private');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff')}
function reply(res,status,data){headers(res);res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data))}
function redirect(res,path){headers(res);res.statusCode=303;res.setHeader('Location',path);res.end()}
function validAction(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return false;
 const n=Object.keys(input).length;
 if(['login','admin_login','logout','import_guest','history','progression'].includes(input.action))return n===1;
 if(typeof input.action==='string'&&input.action.startsWith('push-'))return Push.validAction(input);
 if(typeof input.action==='string'&&input.action.startsWith('rivalry-extended-'))return ExtendedRivalries.validAction(input);
 if(typeof input.action==='string'&&input.action.startsWith('rivalry-'))return Rivalries.validAction(input);
 if(typeof input.action==='string'&&input.action.startsWith('friend-room-'))return TableFriends.validAction(input);
 if(typeof input.action==='string'&&input.action.startsWith('friend-'))return Friends.validAction(input);
 if(typeof input.action==='string'&&input.action.startsWith('club-'))return Clubs.validAction(input);
 if(input.action==='owner_batch_summary')return n===1;
 if(input.action==='redemption_status')return n===1;
 if(input.action==='redeem_owner')return n===2&&Boolean(Owner.normalize(input.code));
 if(input.action==='delete')return n===2&&input.confirm===true;
 if(input.action==='preferences'&&n===3){try{preferences(input);return true}catch{return false}}
 return false;
}
async function body(req){
 if(String(req.headers['content-type']||'').split(';')[0].trim()!=='application/json')return {status:415};
 if(Number(req.headers['content-length'])>1024)return {status:413};
 let raw;
 try{
  if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);
  else{const chunks=[];let n=0;for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>1024)return {status:413};chunks.push(b)}raw=Buffer.concat(chunks).toString('utf8')}
  if(typeof raw!=='string')return {status:400};
  if(Buffer.byteLength(raw)>1024)return {status:413};
  const value=JSON.parse(raw);return validAction(value)?{value}:{status:400};
 }catch{return {status:400}}
}
function configuration(env){
 const origin=env.PILEHEAD_PLAYER_ORIGIN;
 let validOrigin=false,privacyUrl=null;
 try{const u=new URL(origin);validOrigin=u.protocol==='https:'&&u.origin===origin&&!u.username&&!u.password}catch{}
 try{const u=new URL(env.PILEHEAD_PLAYER_PRIVACY_URL);if(u.origin===origin&&u.pathname!=='/'&&!u.search&&!u.hash&&!u.username&&!u.password)privacyUrl=u.href}catch{}
 const configured=validOrigin&&Boolean(env.PILEHEAD_PLAYER_DATABASE_URL)&&env.PILEHEAD_PLAYER_SCHEMA_READY==='1'&&env.PILEHEAD_ACCOUNT_SCHEMA_READY==='1';
 const clientId=env.PILEHEAD_GOOGLE_CLIENT_ID,clientSecret=env.PILEHEAD_GOOGLE_CLIENT_SECRET,flowSecret=env.PILEHEAD_ACCOUNT_FLOW_SECRET;
 const canonical=origin==='https://pileheads.com'||env.VERCEL_ENV==='production';
 const pilotEmails=[...new Set((env.PILEHEAD_ACCOUNT_PILOT_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean))];
 const pilotValid=pilotEmails.length>0&&pilotEmails.length<=50&&pilotEmails.every(email=>email.length<=254&&/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email));
 const pilotEmailHashes=Array.isArray(env.PILEHEAD_ACCOUNT_PILOT_EMAIL_HASHES)?env.PILEHEAD_ACCOUNT_PILOT_EMAIL_HASHES:[];
 const hashValid=pilotEmailHashes.length>0&&pilotEmailHashes.length<=50&&pilotEmailHashes.every(h=>/^[0-9a-f]{64}$/.test(h));
 const openRegistration=env.VERCEL_ENV==='production'&&origin==='https://pileheads.com'&&env.PILEHEAD_ACCOUNT_OPEN_REGISTRATION==='1';
 const pilotReady=canonical?origin==='https://pileheads.com'&&env.PILEHEAD_ACCOUNT_LIVE_PILOT_ENABLED==='1'&&(env.VERCEL_ENV==='production'?hashValid:pilotValid||hashValid):!pilotEmails.length||pilotValid;
 const enabled=configured&&(openRegistration||pilotReady)&&Boolean(privacyUrl)&&env.PILEHEAD_ACCOUNT_ENABLED==='1'&&Boolean(clientId&&clientSecret&&flowSecret?.length>=32);
 return {configured,enabled,origin,privacyUrl,clientId,clientSecret,flowSecret,adminEmailHashes:Admin.hashes(env),openRegistration,pilotEmails:!openRegistration&&pilotValid?pilotEmails:[],pilotEmailHashes:!openRegistration&&hashValid?pilotEmailHashes:[]};
}
function createHandlers({config,store,history=async()=>[],historyConfigured=false,progression=async()=>null,progressionConfigured=false,friends=async()=>({ok:false}),friendsEnabled=false,friendshipRivalriesEnabled=false,tableFriends=async()=>({ok:false}),tableFriendsEnabled=false,rivalries=async()=>({ok:false}),rivalriesReady=false,rivalriesEnabled=false,extendedRivalries=async()=>({ok:false}),extendedRivalriesReady=false,extendedRivalriesEnabled=false,push=null,pushReady=false,pushEnabled=false,clubs=async()=>({ok:false}),clubsEnabled=false,ownerRedemption=null,ownerRedemptionEnabled=false,ownerRedemptionReady=false,exchange=OIDC.exchangeGoogle,allowRead=limiter(300),allowWrite=limiter(90),allowLogin=limiter(30),now=Date.now}){
 const result=(row,req)=>({enabled:Boolean(config.enabled),privacyUrl:config.privacyUrl??null,profile:publicAccount(row),friendsAvailable:Boolean(row&&config.enabled&&friendsEnabled),...(row&&config.enabled&&friendsEnabled&&friendshipRivalriesEnabled?{friendshipRivalriesEnabled:true}:{}),...(row&&extendedRivalriesReady?{extendedRivalriesAvailable:true,extendedRivalriesEnabled:Boolean(config.enabled&&extendedRivalriesEnabled)}:{}),...(row&&rivalriesReady&&friendsEnabled?{rivalriesAvailable:true,rivalriesEnabled:Boolean(config.enabled&&rivalriesEnabled)}:{}),...(row&&config.enabled&&pushEnabled&&push?.available?{pushAvailable:true}:{}),...(row&&config.enabled&&clubsEnabled?{clubsAvailable:true}:{}),...(row&&config.enabled&&ownerRedemptionReady?{ownerCollectionAvailable:true}:{}),admin:Boolean(row&&req&&Admin.valid(config,req.headers.cookie,session(req),now()))});
 const session=req=>{const value=cookie(req.headers.cookie,SESSION);return TOKEN.test(value||'')?value:null};
 async function api(req,res){
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return reply(res,405,{ok:false})}
  if(!config.configured)return reply(res,req.method==='GET'?200:503,result(null));
  if(req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return reply(res,403,{ok:false});
  if(req.method==='POST'&&req.headers.origin!==config.origin)return reply(res,403,{ok:false});
  if(req.method==='GET'?!allowRead():!allowWrite())return reply(res,429,{ok:false});
  const raw=session(req);
  try{
   if(req.method==='GET'){
    const row=raw?await store.find(raw):null;
    if(raw&&!row){setCookie(res,SESSION,'',0);setCookie(res,Admin.COOKIE,'',0);}
    return reply(res,200,result(row,req));
   }
   const parsed=await body(req);if(parsed.status)return reply(res,parsed.status,{ok:false});
   const b=parsed.value;
   if(b.action==='login'||b.action==='admin_login'){
    if(!config.enabled)return reply(res,503,{ok:false});
    if(!allowLogin())return reply(res,429,{ok:false});
    const {flow,cookie:encoded}=OIDC.createFlow(config.flowSecret,now(),b.action==='admin_login');
    setCookie(res,FLOW,encoded,600);
    return reply(res,200,{url:OIDC.authorizationUrl(config,flow)});
   }
   if(b.action==='owner_batch_summary'){
    if(!raw||!Admin.valid(config,req.headers.cookie,raw,now())||!await store.find(raw))return reply(res,403,{ok:false});
    if(!ownerRedemptionReady||!ownerRedemption)return reply(res,200,{ok:true,available:false});
    return reply(res,200,{ok:true,available:true,redemptionEnabled:ownerRedemptionEnabled,batches:await ownerRedemption.batches()});
   }
   if(b.action==='redemption_status'||b.action==='redeem_owner'){
    if(!config.enabled||!ownerRedemptionReady||!ownerRedemption)return b.action==='redemption_status'?reply(res,200,{available:false}):reply(res,503,{ok:false});
    if(!raw||!await store.find(raw))return reply(res,401,{ok:false});
    if(b.action==='redemption_status')return reply(res,200,{available:true,redemptionEnabled:ownerRedemptionEnabled,physicalOwner:await ownerRedemption.status(raw)});
    if(!ownerRedemptionEnabled)return reply(res,503,{ok:false});
    const claimed=await ownerRedemption.claim(raw,b.code);
    return reply(res,claimed?200:409,claimed?{ok:true,physicalOwner:true}:{ok:false});
   }
   if(b.action==='progression'){
    if(!progressionConfigured)return reply(res,200,{available:false,progression:null});
    if(!raw)return reply(res,401,{ok:false});
    const progress=await progression(raw);
    if(!progress)return reply(res,401,{ok:false});
    return reply(res,200,{available:true,progression:progress});
   }
   if(b.action==='history'){
    if(!historyConfigured)return reply(res,200,{available:false,rounds:[]});
    if(!raw||!await store.find(raw))return reply(res,401,{ok:false});
    return reply(res,200,{available:true,rounds:await history(raw)});
   }
   if(!raw)return reply(res,401,{ok:false});
   if(b.action==='logout'){
    await store.logout(raw);setCookie(res,SESSION,'',0);setCookie(res,Admin.COOKIE,'',0);return reply(res,200,result(null));
   }
   if(b.action==='delete'){
    if(!await store.remove(raw)){setCookie(res,SESSION,'',0);setCookie(res,Admin.COOKIE,'',0);return reply(res,401,{ok:false})}
    setCookie(res,SESSION,'',0);setCookie(res,Admin.COOKIE,'',0);return reply(res,200,result(null));
   }
   if(b.action.startsWith('push-')){
    if(!pushReady||!push?.available||(b.action!=='push-disable'&&(!config.enabled||!pushEnabled)))return reply(res,503,{ok:false});
    if(!await store.find(raw))return reply(res,401,{ok:false});
    const result=await push.action(raw,b);return reply(res,result.ok?200:409,result);
   }
   if(b.action.startsWith('rivalry-extended-')){
    if(!extendedRivalriesReady||(b.action!=='rivalry-extended-disable'&&(!config.enabled||!extendedRivalriesEnabled)))return reply(res,503,{ok:false});
    if(!await store.find(raw))return reply(res,401,{ok:false});
    const result=await extendedRivalries(raw,b);
    if(result.ok&&b.action==='rivalry-extended-challenge'&&pushEnabled&&push?.available){
     // Invitation is already committed. Push failure never changes its outcome.
     try{await push.challenge(raw,b)}catch{/* No private endpoint/error logging. */}
    }
    return reply(res,result.ok?200:409,result);
   }
   if(b.action.startsWith('rivalry-')){
    if(!rivalriesReady||(b.action!=='rivalry-disable'&&(!config.enabled||!rivalriesEnabled)))return reply(res,503,{ok:false});
    if(!await store.find(raw))return reply(res,401,{ok:false});
    const result=await rivalries(raw,b);return reply(res,result.ok?200:409,result);
   }
   if(!config.enabled)return reply(res,503,{ok:false});
   if(b.action.startsWith('club-')){
     if(!clubsEnabled)return reply(res,503,{ok:false});
     if(!await store.find(raw))return reply(res,401,{ok:false});
     const result=await clubs(raw,b);return reply(res,result.ok?200:409,result);
    }
    if(b.action.startsWith('friend-room-')){
     if(!tableFriendsEnabled||!friendshipRivalriesEnabled)return reply(res,503,{ok:false});
     if(!await store.find(raw))return reply(res,401,{ok:false});
     const result=await tableFriends(raw,b);return reply(res,result.ok?200:409,result);
    }
    if(b.action.startsWith('friend-')){
    if(!friendsEnabled)return reply(res,503,{ok:false});
    if(!await store.find(raw))return reply(res,401,{ok:false});
    const modern=['friend-invite-stats','friend-accept-stats','friend-revoke-stats'].includes(b.action);
    if(modern&&!friendshipRivalriesEnabled||friendshipRivalriesEnabled&&['friend-invite','friend-accept'].includes(b.action))return reply(res,409,{ok:false});
    const result=await friends(raw,b);return reply(res,result.ok?200:409,result);
   }
   if(b.action==='preferences'){
    const row=await store.preferences(raw,b);if(!row)return reply(res,401,{ok:false});return reply(res,200,result(row,req));
   }
   if(b.action==='import_guest'){
    const guest=guestToken(req.headers.cookie);
    const row=guest?await store.importGuestPreferences(raw,guest):null;
    if(!row)return reply(res,409,{ok:false});return reply(res,200,result(row,req));
   }
   return reply(res,400,{ok:false});
  }catch{return reply(res,503,{ok:false})}
 }
 async function callback(req,res){
  if(req.method!=='GET'){res.setHeader('Allow','GET');return reply(res,405,{ok:false})}
  setCookie(res,FLOW,'',0);
  if(!config.enabled)return redirect(res,'/profile?login=unavailable');
  try{
   const url=new URL(req.url,config.origin);
   const one=key=>url.searchParams.getAll(key).length===1?url.searchParams.get(key):null;
   const flow=OIDC.readFlow(cookie(req.headers.cookie,FLOW),config.flowSecret,now()),code=one('code'),state=one('state'),issuer=url.searchParams.getAll('iss');
   if(!flow||!OIDC.safeEqual(state,flow.state)||!code||code.length>2048||url.searchParams.has('error')||issuer.length>1||(issuer.length===1&&issuer[0]!=='https://accounts.google.com')||!allowLogin())
    return redirect(res,'/profile?login=failed');
   const identity=await exchange(config,code,flow);
   const opened=await store.loginVerifiedIdentity(identity,session(req));
   setCookie(res,SESSION,opened.token,TTL);
   const proof=Admin.issue(config,identity,opened.token,now());
   setCookie(res,Admin.COOKIE,proof||'',proof?Admin.TTL:0);
   return redirect(res,flow.admin?'/control-center':'/profile');
  }catch{return redirect(res,'/profile?login=failed')}
 }
 return {api,callback};
}
let db;
const store=createAccountStore((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const history=async raw=>{
 const key=require('./account-store.cjs').digest(raw);
 if(!key)return[];
 db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);
 return PrivateHistory.publicHistory(await db.query(PrivateHistory.SQL.list,[key]));
};
const progression=async raw=>{
 const key=require('./account-store.cjs').digest(raw);
 if(!key)return null;
 db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);
 return Progression.snapshot((await db.query(Progression.SQL.read,[key]))[0]);
};
const tableFriends=TableFriends.createTableFriends((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const friends=Friends.createFriends((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const rivalries=Rivalries.createRivalries((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const extendedRivalries=ExtendedRivalries.createExtendedRivalries((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const clubs=Clubs.createClubs((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const ownerRedemption=Owner.createRedemption((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)});
const rates={allowRead:limiter(300),allowWrite:limiter(90),allowLogin:limiter(30)};
function handlersFor(env){return createHandlers({config:configuration(env),store,history,historyConfigured:PrivateHistory.configured(env),progression,progressionConfigured:Progression.configured(env),friends,friendsEnabled:env.PILEHEAD_FRIENDS_ENABLED==='1'&&env.PILEHEAD_FRIENDS_SCHEMA_READY==='1',friendshipRivalriesEnabled:env.PILEHEAD_FRIENDSHIP_RIVALRIES_ENABLED==='1'&&env.PILEHEAD_FRIENDSHIP_RIVALRIES_SCHEMA_READY==='1'&&env.PILEHEAD_RIVALRY_EXTENDED_ENABLED==='1'&&PrivateHistory.enabled(env),tableFriends,tableFriendsEnabled:env.PILEHEAD_TABLE_FRIENDS_ENABLED==='1'&&env.PILEHEAD_TABLE_FRIENDS_SCHEMA_READY==='1',rivalries,rivalriesReady:env.PILEHEAD_RIVALRIES_SCHEMA_READY==='1',rivalriesEnabled:env.PILEHEAD_RIVALRIES_ENABLED==='1'&&env.PILEHEAD_RIVALRIES_SCHEMA_READY==='1'&&PrivateHistory.enabled(env)&&env.PILEHEAD_FRIENDS_ENABLED==='1',extendedRivalries,extendedRivalriesReady:env.PILEHEAD_RIVALRY_EXTENDED_SCHEMA_READY==='1',extendedRivalriesEnabled:env.PILEHEAD_RIVALRY_EXTENDED_ENABLED==='1'&&env.PILEHEAD_RIVALRY_EXTENDED_SCHEMA_READY==='1'&&env.PILEHEAD_RIVALRIES_ENABLED==='1'&&PrivateHistory.enabled(env),push:Push.createPush((sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)},env),pushReady:env.PILEHEAD_PUSH_SCHEMA_READY==='1',pushEnabled:env.PILEHEAD_PUSH_ENABLED==='1'&&env.PILEHEAD_PUSH_SCHEMA_READY==='1'&&PrivateHistory.enabled(env),clubs,clubsEnabled:env.PILEHEAD_CLUBS_ENABLED==='1'&&env.PILEHEAD_CLUBS_SCHEMA_READY==='1',ownerRedemption,ownerRedemptionReady:env.PILEHEAD_OWNER_REDEMPTION_SCHEMA_READY==='1',ownerRedemptionEnabled:env.PILEHEAD_OWNER_REDEMPTION_ENABLED==='1'&&env.PILEHEAD_OWNER_REDEMPTION_SCHEMA_READY==='1',...rates})}
const handlers={
 api:async(req,res)=>handlersFor(await Runtime.load()).api(req,res),
 callback:async(req,res)=>handlersFor(await Runtime.load()).callback(req,res)
};
async function authorizeAdmin(req){
 if(req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return false;
 const raw=Admin.cookie(req.headers.cookie,SESSION);
 if(!raw||!Admin.cookie(req.headers.cookie,Admin.COOKIE))return false;
 const config=configuration(await Runtime.load());
 return (!req.headers.origin||req.headers.origin===config.origin)&&Admin.valid(config,req.headers.cookie,raw)&&Boolean(await store.find(raw));
}
module.exports={...handlers,createHandlers,configuration,validAction,authorizeAdmin,SESSION,FLOW};
