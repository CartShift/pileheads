"use strict";

const crypto=require("node:crypto");
const Analytics=require("../scripts/analytics-policy.cjs");
const {validateSubmission,summarizeRows,validateWaitlistRequest}=require("../scripts/growth-core.cjs");
const {funnelAction,funnelSummary}=require("../scripts/funnel-server.cjs");
const {marketingAdminAction}=require("../scripts/marketing-admin.cjs");
const MarketingProvider=require("../scripts/marketing-provider.cjs");
const {tableSummary}=require("../scripts/table-growth.cjs");
const {removeByToken}=require("../scripts/marketing-dispatch.cjs");
const hex=()=>crypto.randomBytes(32).toString("hex");
const digest=value=>crypto.createHash("sha256").update(value).digest("hex");
const token=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
let sql, databaseUrl;
async function query(text,params) {
  const url=process.env.PILEHEAD_GROWTH_DATABASE_URL;
  if(!sql||databaseUrl!==url){sql=require("@neondatabase/serverless").neon(url);databaseUrl=url;}
  return sql.query(text,params);
}
function configured(env) {
  const ready=!!env.PILEHEAD_GROWTH_DATABASE_URL;
  const origin=env.PILEHEAD_GROWTH_ORIGIN||"https://pileheads.com";
  let privacyUrl=null;
  try { const u=new URL(env.PILEHEAD_GROWTH_PRIVACY_URL); if(u.protocol==="https:"&&u.origin===origin&&u.pathname!=="/"&&!u.search&&!u.hash&&!u.username&&!u.password)privacyUrl=u.href; } catch {}
  const noticeVersion=/^[a-zA-Z0-9._-]{1,40}$/.test(env.PILEHEAD_GROWTH_NOTICE_VERSION||"")?env.PILEHEAD_GROWTH_NOTICE_VERSION:null;
  const approved=ready&&!!privacyUrl&&!!noticeVersion;
  const reports=approved&&env.PILEHEAD_GROWTH_ENABLED==="1";
  // Production only; credentials and approved notice still gate collection.
  // Leave the emergency switch unset in normal operation.
  const waitlist=approved&&env.VERCEL_ENV==="production"&&env.PILEHEAD_CAPTURE_DISABLED!=="1"&&!!env.RESEND_API_KEY&&!!env.PILEHEAD_WAITLIST_FROM;
  // Aggregate page-source counting only after db/growth-v6-waitlist-source.sql
  // has been applied explicitly. Until then the source field is validated
  // and discarded, so deploying this code before the migration is safe.
  const waitlistSourceSchemaReady=ready&&env.PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY==="1";
  // Channel-level aggregate counting only after
  // db/growth-v7-waitlist-channel.sql; until then channel is validated
  // and discarded, so deploying before the migration is safe.
  const waitlistChannelSchemaReady=waitlistSourceSchemaReady&&env.PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY==="1";
  // The round-end prompt is enabled with the waitlist after both aggregate
  // migrations are verified; the shared emergency switch closes both.
  const postRoundCapture=waitlist&&waitlistChannelSchemaReady;
  const funnelSchemaReady=ready&&env.PILEHEAD_FUNNEL_SCHEMA_READY==="1";
  const funnel=approved&&funnelSchemaReady&&env.PILEHEAD_FUNNEL_ENABLED==="1";
  const operator=ready&&(env.VERCEL_ENV==='production'||(!!env.PILEHEAD_GROWTH_OPERATOR_TOKEN&&env.PILEHEAD_GROWTH_OPERATOR_TOKEN.length>=32));
  const organicSearchSchemaReady=funnelSchemaReady&&env.PILEHEAD_ORGANIC_FUNNEL_SCHEMA_READY==="1";
  const organicSearch=funnel&&organicSearchSchemaReady&&env.PILEHEAD_ORGANIC_FUNNEL_ENABLED==="1";
  return {reports,waitlist,postRoundCapture,waitlistSourceSchemaReady,waitlistChannelSchemaReady,operator,funnel,funnelSchemaReady,organicSearchSchemaReady,organicSearch,qrFunnelSchemaReady:funnelSchemaReady&&env.PILEHEAD_QR_FUNNEL_SCHEMA_READY==="1",qrPartnerReady:funnelSchemaReady&&env.PILEHEAD_QR_FUNNEL_SCHEMA_READY==="1"&&env.PILEHEAD_QR_PARTNER_SCHEMA_READY==="1",privacyUrl:reports||waitlist||funnel?privacyUrl:null,noticeVersion:reports||waitlist||funnel?noticeVersion:null};
}
function authorized(header,secret) {
  if(typeof header!=="string"||typeof secret!=="string"||secret.length<32)return false;
  return crypto.timingSafeEqual(Buffer.from(digest(header)),Buffer.from(digest("Bearer "+secret)));
}
async function sendEmail(env,email,confirm,unsubscribe) {
  const base=env.PILEHEAD_GROWTH_ORIGIN||"https://pileheads.com";
  const response=await fetch("https://api.resend.com/emails",{
    method:"POST",signal:AbortSignal.timeout(8000),
    headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({from:env.PILEHEAD_WAITLIST_FROM,to:[email],subject:"Confirm your PILEHEADS deck updates",
      text:"You requested an update about the physical PILEHEADS deck. Confirm only if you want to receive it:\n"+base+"/deck-updates#confirm="+confirm+
      "\n\nDidn't request this? Ignore this email or remove the request:\n"+base+"/deck-updates#unsubscribe="+unsubscribe})
  });
  if(!response.ok)throw Error("mail_failed");
}
function ipRateKey(req,env){
  // Vercel's platform-provided forwarding header only. Never persist raw IP;
  // no fallback to caller-controlled X-Forwarded-For.
  const ip=env.VERCEL==="1"?String(req.headers["x-vercel-forwarded-for"]||"").split(",")[0].trim():"";
  if(!require("node:net").isIP(ip))return null;
  return crypto.createHmac("sha256",env.PILEHEAD_GROWTH_DATABASE_URL).update("waitlist-ip-v1|"+new Date().toISOString().slice(0,10)+"|"+ip).digest("hex");
}
function createHandler({env=process.env,db=query,mail=sendEmail,admin=req=>require('../scripts/account-api.cjs').authorizeAdmin(req)}={}) {
  let guardProbe=null,guardAt=0;
  async function guardReady(){
    if(guardProbe&&Date.now()-guardAt<30000)return guardProbe;
    guardAt=Date.now();
    guardProbe=(async()=>{try{
      const rows=await db("SELECT to_regprocedure('public.pileheads_claim_waitlist(text,text,text,text,text,boolean)') IS NOT NULL AS ready",[]);
      return rows[0]?.ready===true;
    }catch{return false;}})();
    return guardProbe;
  }
  async function quota(kind,limit) {
    const rows=await db("INSERT INTO pileheads_growth_quota(day,kind,hits) VALUES(current_date,$1,1) ON CONFLICT(day,kind) DO UPDATE SET hits=pileheads_growth_quota.hits+1 WHERE pileheads_growth_quota.hits<$2 RETURNING hits",[kind,limit]);
    return rows.length>0;
  }
  return async function handler(req,res) {
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    const send=(status,value)=>res.status(status).json(value);
    const flags=configured(env);
    const origin=env.PILEHEAD_GROWTH_ORIGIN||"https://pileheads.com";
    try {
      if(req.method==="GET"&&req.query?.analytics_policy==="1")return send(200,Analytics.policy(env,req.headers,req.headers["sec-gpc"]==="1"?{}:await Analytics.settings(db,env)));
      if(req.method==="GET"&&req.query?.status==="1")return send(200,{ok:true,reports:flags.reports,waitlist:flags.waitlist,postRoundCapture:flags.postRoundCapture,funnel:flags.funnel,privacyUrl:flags.privacyUrl,noticeVersion:flags.noticeVersion,...(flags.organicSearch?{organicSearch:true}:{})});
      if(req.method==="GET"&&req.query?.summary==="1"){
        if(!flags.operator||!(env.VERCEL_ENV==='production'?await admin(req):authorized(req.headers.authorization,env.PILEHEAD_GROWTH_OPERATOR_TOKEN)))return send(401,{ok:false,error:"unauthorized"});
        const rows=flags.reports?await db("SELECT report,attribution FROM pileheads_growth_reports WHERE created_at>=now()-interval '30 days' ORDER BY created_at DESC LIMIT 10001",[]):[];
        if(rows.length>10000)return send(503,{ok:false,error:"report_limit"});
        const guarded=await guardReady();
        const quotaState=guarded?await db("SELECT hits FROM pileheads_growth_quota WHERE day=(now() AT TIME ZONE 'UTC')::date AND kind='waitlist'",[]):[];
        const counts=await db("SELECT count(*) FILTER(WHERE confirmed_at IS NOT NULL)::integer AS confirmed,count(*) FILTER(WHERE confirmed_at IS NULL AND expires_at>now())::integer AS pending FROM pileheads_waitlist",[]);
        const waitlistSources=flags.waitlistSourceSchemaReady?Object.fromEntries((await db("SELECT source,sum(requests)::integer AS requests FROM pileheads_waitlist_source_daily WHERE day>=current_date-29 GROUP BY source",[])).map(r=>[r.source,Number(r.requests||0)])):null;
        const waitlistChannels=flags.waitlistChannelSchemaReady?Object.fromEntries((await db("SELECT channel,sum(requests)::integer AS requests FROM pileheads_waitlist_source_daily WHERE day>=current_date-29 GROUP BY channel",[])).map(r=>[r.channel,Number(r.requests||0)])):null;
        const funnel=flags.funnelSchemaReady?await funnelSummary(db,flags.organicSearchSchemaReady):null;
        const aggregateSettings=await Analytics.settings(db,env);
        const aggregate=aggregateSettings.ready?await Analytics.summary(db):null;
        const aggregateByChannel=aggregateSettings.ready?await Analytics.summaryByChannelAuto(db):null;
        const tables=await tableSummary(db);
        return send(200,{ok:true,windowDays:30,...(tables?{tables}:{}),...(guarded?{waitlistQuota:{used:Number(quotaState[0]?.hits||0),limit:80,warning:Number(quotaState[0]?.hits||0)>=64}}:{}),...summarizeRows(rows),funnel,aggregate,aggregateSettings,...(aggregateByChannel?{aggregateByChannel}:{}),waitlist:{confirmed:Number(counts[0]?.confirmed||0),pending:Number(counts[0]?.pending||0),...(waitlistSources?{sourcesLast30Days:waitlistSources}:{}),...(waitlistChannels?{channelsLast30Days:waitlistChannels}:{})}});
      }
      if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return send(405,{ok:false,error:"method"});}
      if(req.headers.origin!==origin)return send(403,{ok:false,error:"origin"});
      if(!String(req.headers["content-type"]||"").startsWith("application/json"))return send(415,{ok:false,error:"json_required"});
      if(Number(req.headers["content-length"]||0)>4096)return send(413,{ok:false,error:"too_large"});
      let b;
      try{
        const raw=typeof req.body==="string"?req.body:JSON.stringify(req.body);
        if(!raw||Buffer.byteLength(raw)>4096)return send(413,{ok:false,error:"too_large"});
        b=JSON.parse(raw);
      }catch{return send(400,{ok:false,error:"invalid_json"});}
      if(b?.action==="aggregate_set_approval"){
        if(!flags.operator||env.VERCEL_ENV!=="production"||!await admin(req))return send(401,{ok:false,error:"unauthorized"});
        if(Object.keys(b).sort().join(",")!=="action,approved"||typeof b.approved!=="boolean")return send(400,{ok:false,error:"invalid_approval"});
        const aggregateSettings=await Analytics.setApproved(db,env,b.approved);
        return aggregateSettings?send(200,{ok:true,aggregateSettings}):send(503,{ok:false,error:"unavailable"});
      }
      if(b?.action==="aggregate_event"){
        if(!Analytics.policy(env,req.headers,req.headers["sec-gpc"]==="1"?{}:await Analytics.settings(db,env)).aggregate)return send(503,{ok:false,error:"disabled"});
        if(!Analytics.validEvent(b))return send(400,{ok:false,error:"invalid_metric"});
        // Channel attribution activates automatically once the growth-v8
        // schema is detected; before that the validated channel is
        // discarded and the legacy bucket is counted. No flag to flip.
        await Analytics.countAuto(db,b.metric,b.channel);return send(202,{ok:true});
      }
      if(b?.action==="waitlist_campaign_unsubscribe"){
        if(!MarketingProvider.schemaReady(env))return send(503,{ok:false,error:"disabled"});
        if(Object.keys(b).sort().join(",")!=="action,token"||!token(b.token))return send(400,{ok:false,error:"invalid_token"});
        await removeByToken(db,b.token);return send(200,{ok:true});
      }
      if(typeof b?.action==="string"&&b.action.startsWith("marketing_")){
        if(!flags.operator||!(env.VERCEL_ENV==='production'?await admin(req):authorized(req.headers.authorization,env.PILEHEAD_GROWTH_OPERATOR_TOKEN)))return send(401,{ok:false,error:"unauthorized"});
        const result=await marketingAdminAction(db,env,b);return send(result.status,result.body);
      }
      if(["funnel_start","funnel_event","funnel_delete"].includes(b?.action)){
        if(!flags.funnelSchemaReady)return send(503,{ok:false,error:"disabled"});
        const result=await funnelAction(db,flags,b);return send(result.status,result.body);
      }
      if(b?.action==="report"){
        if(!flags.reports)return send(503,{ok:false,error:"disabled"});
        let data;try{if(b.noticeVersion!==flags.noticeVersion)throw Error("notice_changed");data=validateSubmission(b);}catch{return send(400,{ok:false,error:"invalid_report"});}
        if(!(await quota("report",300)))return send(429,{ok:false,error:"try_later"});
        await db("INSERT INTO pileheads_growth_reports(id,report,attribution,notice_version) VALUES($1,$2::jsonb,$3::jsonb,$4) ON CONFLICT(id) DO NOTHING",[data.id,JSON.stringify(data.report),JSON.stringify(data.attribution),flags.noticeVersion]);
        return send(202,{ok:true});
      }
      if(b?.action==="waitlist_request"){
        if(!flags.waitlist)return send(503,{ok:false,error:"disabled"});
        const request=validateWaitlistRequest(b,flags.noticeVersion);
        if(!request)return send(400,{ok:false,error:"invalid_request"});
        if(request.source==="post_round_first"&&!flags.postRoundCapture)return send(503,{ok:false,error:"disabled"});
        const email=request.email;
        // Honeypot: answer exactly like a normal accepted request, but store
        // nothing, send nothing and do not consume the shared daily quota.
        // The identical response keeps this from becoming an oracle for
        // whether an address is already registered.
        if(request.honeypot)return send(202,{ok:true});
        const guarded=await guardReady();
        if(!guarded&&!(await quota("waitlist",50)))return send(429,{ok:false,error:"try_later"});
        const confirm=hex(),unsubscribe=hex(),hash=digest(confirm);
        let claimed=false;
        if(guarded){
          const result=await db("SELECT public.pileheads_claim_waitlist($1,$2,$3,$4,$5,$6) AS outcome",[email,hash,digest(unsubscribe),flags.noticeVersion,ipRateKey(req,env),MarketingProvider.schemaReady(env)]);
          const outcome=result[0]?.outcome;
          if(outcome==="throttled")return send(429,{ok:false,error:"try_later"});
          if(outcome==="paused")console.warn("PILEHEADS waitlist daily mail quota reached");
          if(!["claimed","inert","paused"].includes(outcome))throw Error("waitlist_guard");
          claimed=outcome==="claimed";
        }else{
          if(MarketingProvider.schemaReady(env)&&(await db("SELECT 1 FROM pileheads_marketing_suppression WHERE email=$1",[email])).length)return send(202,{ok:true});
          const rows=await db("INSERT INTO pileheads_waitlist(email,confirm_hash,unsubscribe_hash,expires_at,notice_version) VALUES($1,$2,$3,now()+interval '24 hours',$4) ON CONFLICT(email) DO UPDATE SET confirm_hash=excluded.confirm_hash,unsubscribe_hash=excluded.unsubscribe_hash,requested_at=now(),expires_at=excluded.expires_at,notice_version=excluded.notice_version WHERE pileheads_waitlist.confirmed_at IS NULL AND pileheads_waitlist.requested_at<now()-interval '15 minutes' RETURNING email",[email,hash,digest(unsubscribe),flags.noticeVersion]);
          claimed=rows.length>0;
        }
        if(flags.waitlistSourceSchemaReady){
          // Aggregate daily count by fixed page category, recorded independently of the address lookup and never joined to the email address, so it
          // cannot reveal whether this address was new or already known.
          // Best effort: a counting failure must not block a signup.
          try{
            if(flags.waitlistChannelSchemaReady)await db("INSERT INTO pileheads_waitlist_source_daily(day,source,channel,requests) VALUES(current_date,$1,$2,1) ON CONFLICT(day,source,channel) DO UPDATE SET requests=pileheads_waitlist_source_daily.requests+1",[request.source,request.channel]);
            else if(request.source!=="post_round_first")await db("INSERT INTO pileheads_waitlist_source_daily(day,source,requests) VALUES(current_date,$1,1) ON CONFLICT(day,source) DO UPDATE SET requests=pileheads_waitlist_source_daily.requests+1",[request.source]);
          }
          catch(error){
            // Pre-growth-v12 constraint: 'itch' is not yet allowed, and the
            // failed INSERT counted nothing. Retry once as 'other', its
            // historical bucket, so a signup is never lost to attribution.
            let counted=false;
            if(flags.waitlistChannelSchemaReady&&request.channel==="itch"&&error?.code==="23514"){
              try{await db("INSERT INTO pileheads_waitlist_source_daily(day,source,channel,requests) VALUES(current_date,$1,$2,1) ON CONFLICT(day,source,channel) DO UPDATE SET requests=pileheads_waitlist_source_daily.requests+1",[request.source,"other"]);counted=true;}catch{}
            }
            if(!counted)console.warn("PILEHEADS waitlist source counting failed");
          }
        }
        if(claimed)try{await mail(env,email,confirm,unsubscribe);}catch{
          await db("DELETE FROM pileheads_waitlist WHERE confirm_hash=$1 AND confirmed_at IS NULL",[hash]);
          console.warn("PILEHEADS waitlist confirmation delivery failed");
        }
        // Identical response for existing addresses, pending requests and send failures.
        return send(202,{ok:true});
      }
      if(b?.action==="waitlist_confirm"||b?.action==="waitlist_unsubscribe"){
        // Removal remains available after new registrations are switched off.
        if(!env.PILEHEAD_GROWTH_DATABASE_URL)return send(503,{ok:false,error:"disabled"});
        if(Object.keys(b).sort().join(",")!=="action,token"||!token(b.token))return send(400,{ok:false,error:"invalid_token"});
        if(b.action==="waitlist_confirm"){
          const rows=await db("UPDATE pileheads_waitlist SET confirmed_at=now(),confirm_hash=NULL WHERE confirm_hash=$1 AND confirmed_at IS NULL AND expires_at>now() RETURNING confirmed_at",[digest(b.token)]);
          return rows.length?send(200,{ok:true}):send(400,{ok:false,error:"invalid_or_expired"});
        }
        await db("DELETE FROM pileheads_waitlist WHERE unsubscribe_hash=$1",[digest(b.token)]);
        return send(200,{ok:true});
      }
      return send(400,{ok:false,error:"unknown_action"});
    }catch{
      // Never print driver errors: they can contain emails or SQL parameters.
      console.warn("PILEHEADS growth request failed");
      return send(503,{ok:false,error:"unavailable"});
    }
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
