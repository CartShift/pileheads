"use strict";
const crypto=require("node:crypto");
const P=require("./marketing-provider.cjs");
const {attribution,playHref}=require("../apps/web/lib/growth-attribution.cjs");
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const response=(status,body)=>({status,body});
const ok=(b={})=>response(200,{ok:true,...b});
const fail=(status,error)=>response(status,{ok:false,error});
const QUEUE_SQL=`WITH campaign AS MATERIALIZED (
 SELECT c.id FROM pileheads_marketing_campaigns c
 JOIN pileheads_marketing_preview_jobs p ON p.campaign_revision=c.id
 WHERE c.id=$1 AND c.workflow='deck_update' AND c.state='approved'
 AND c.scheduled_for>now()-interval '7 days' AND p.state='completed' AND p.notice_version=$2 FOR UPDATE OF c
), recipients AS MATERIALIZED (
 SELECT w.email FROM pileheads_waitlist w
 WHERE EXISTS(SELECT 1 FROM campaign) AND w.confirmed_at IS NOT NULL AND w.notice_version=$2
 AND NOT EXISTS(SELECT 1 FROM pileheads_marketing_suppression s WHERE s.email=w.email)
 ORDER BY w.email LIMIT 51
), batch AS (
 INSERT INTO pileheads_marketing_batches(campaign_revision,notice_version,recipient_count)
 SELECT id,$2,(SELECT count(*) FROM recipients)::integer FROM campaign
 WHERE (SELECT count(*) FROM recipients) BETWEEN 1 AND 50
 ON CONFLICT(campaign_revision) DO NOTHING RETURNING campaign_revision
), added AS (
 INSERT INTO pileheads_marketing_deliveries(campaign_revision,email)
 SELECT b.campaign_revision,r.email FROM batch b CROSS JOIN recipients r RETURNING id
) SELECT count(*)::integer AS queued FROM added`;
// Each claim consumes at most one daily/monthly quota and at most one
// seven-day per-recipient slot. Conservative quota consumption is deliberate
// if a later concurrent guard fails. No provider request before durable claim.
const CLAIM_SQL=`WITH selected AS MATERIALIZED (
 SELECT j.id,j.email FROM pileheads_marketing_deliveries j
 JOIN pileheads_marketing_batches b ON b.campaign_revision=j.campaign_revision
 JOIN pileheads_marketing_campaigns c ON c.id=b.campaign_revision
 JOIN pileheads_waitlist w ON w.email=j.email
 WHERE j.state='queued' AND c.state='approved' AND c.scheduled_for<=now() AND c.scheduled_for>now()-interval '7 days'
 AND b.notice_version=$1 AND w.notice_version=$1 AND w.confirmed_at IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM pileheads_marketing_suppression s WHERE s.email=j.email)
 AND NOT EXISTS(SELECT 1 FROM pileheads_marketing_cooldowns k WHERE k.email=j.email AND k.last_attempt>now()-interval '7 days')
 ORDER BY j.created_at,j.id LIMIT 1 FOR UPDATE OF c,j,w SKIP LOCKED
), daily AS (
 INSERT INTO pileheads_marketing_budgets(period,starts_on,attempts)
 SELECT 'day',(now() AT TIME ZONE 'UTC')::date,1 FROM selected
 ON CONFLICT(period,starts_on) DO UPDATE SET attempts=pileheads_marketing_budgets.attempts+1
 WHERE pileheads_marketing_budgets.attempts<20 RETURNING attempts
), monthly AS (
 INSERT INTO pileheads_marketing_budgets(period,starts_on,attempts)
 SELECT 'month',date_trunc('month',now() AT TIME ZONE 'UTC')::date,1 FROM selected WHERE EXISTS(SELECT 1 FROM daily)
 ON CONFLICT(period,starts_on) DO UPDATE SET attempts=pileheads_marketing_budgets.attempts+1
 WHERE pileheads_marketing_budgets.attempts<200 RETURNING attempts
), cooldown AS (
 INSERT INTO pileheads_marketing_cooldowns(email,last_attempt)
 SELECT email,now() FROM selected WHERE EXISTS(SELECT 1 FROM monthly)
 ON CONFLICT(email) DO UPDATE SET last_attempt=excluded.last_attempt
 WHERE pileheads_marketing_cooldowns.last_attempt<=now()-interval '7 days' RETURNING email
) UPDATE pileheads_marketing_deliveries j SET state='sending',claimed_at=now()
 FROM selected s,cooldown k WHERE j.id=s.id AND s.email=k.email AND j.state='queued' RETURNING j.id`;
const PREPARE_SQL=`WITH prepared AS (
 UPDATE pileheads_marketing_deliveries j SET prepared_at=now()
 FROM pileheads_marketing_batches b,pileheads_marketing_campaigns c,pileheads_waitlist w
 WHERE j.id=$1 AND j.state='sending' AND j.prepared_at IS NULL
 AND b.campaign_revision=j.campaign_revision AND c.id=b.campaign_revision AND c.state='approved' AND c.scheduled_for>now()-interval '7 days'
 AND b.notice_version=$3 AND w.email=j.email AND w.confirmed_at IS NOT NULL AND w.notice_version=$3
 AND NOT EXISTS(SELECT 1 FROM pileheads_marketing_suppression s WHERE s.email=j.email)
 RETURNING j.id,j.email,c.title,c.content
), stored AS (
 INSERT INTO pileheads_marketing_unsubscribe_tokens(token_hash,email)
 SELECT $2,email FROM prepared RETURNING email
) SELECT p.* FROM prepared p JOIN stored s ON s.email=p.email`;
const SETTLE_SQL="UPDATE pileheads_marketing_deliveries SET state=$2,provider_id=$3,finished_at=now() WHERE id=$1 AND state='sending' RETURNING id";
const CANCEL_SQL=`UPDATE pileheads_marketing_deliveries j SET state='cancelled',finished_at=now()
 FROM pileheads_marketing_batches b,pileheads_marketing_campaigns c
 WHERE j.state='queued' AND j.campaign_revision=b.campaign_revision AND c.id=b.campaign_revision
 AND (c.state<>'approved' OR c.scheduled_for<=now()-interval '7 days' OR b.notice_version<>$1 OR NOT EXISTS(
 SELECT 1 FROM pileheads_waitlist w WHERE w.email=j.email AND w.confirmed_at IS NOT NULL AND w.notice_version=$1)
 OR EXISTS(SELECT 1 FROM pileheads_marketing_suppression s WHERE s.email=j.email))`;
async function dispatchOne(db,env,send=P.sendEmail){
 if(!P.emailConfigured(env))return fail(503,"delivery_disabled");
 const notice=env.PILEHEAD_GROWTH_NOTICE_VERSION;
 // Bounded pilot snapshots, no automatic retry after uncertain provider state.
 await db("UPDATE pileheads_marketing_deliveries SET state='unknown',finished_at=now() WHERE state='sending' AND claimed_at<now()-interval '10 minutes'",[]);
 await db(CANCEL_SQL,[notice]);
 const claimed=await db(CLAIM_SQL,[notice]);if(!claimed.length)return ok({state:"no_due_eligible_job"});
 const id=claimed[0].id,unsubscribe=crypto.randomBytes(32).toString("hex");
 const rows=await db(PREPARE_SQL,[id,P.hash(unsubscribe),notice]);
 if(!rows.length){await db(SETTLE_SQL,[id,"cancelled",null]);return ok({state:"cancelled"});}
 let outcome;
 try{outcome=await send(env,rows[0],unsubscribe);}catch{outcome={state:"unknown"};}
 if(!["accepted","unknown","rejected"].includes(outcome?.state)||outcome.state==="accepted"&&!P.uuid(outcome.providerId))outcome={state:"unknown"};
 const settled=await db(SETTLE_SQL,[id,outcome.state,outcome.state==="accepted"?outcome.providerId:null]);
 return ok({state:settled.length?outcome.state:"reconciliation_required"});
}
async function removeByToken(db,raw){
 if(!P.token(raw))return false;
 await db("DELETE FROM pileheads_waitlist w USING pileheads_marketing_unsubscribe_tokens t WHERE t.email=w.email AND t.token_hash=$1",[P.hash(raw)]);
 return true;
}
async function dispatchAction(db,env,b,{send=P.sendEmail,buffer=P.createBufferDraft}={}){
 if(!P.schemaReady(env)||env.PILEHEAD_MARKETING_WORKSPACE_ENABLED!=="1"||env.PILEHEAD_MARKETING_SCHEMA_READY!=="1")return fail(503,"delivery_schema_disabled");
 if(b.action==="marketing_delivery_status"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  const deliveries=await db("SELECT campaign_revision,state,count(*)::integer AS count FROM pileheads_marketing_deliveries GROUP BY campaign_revision,state ORDER BY campaign_revision,state LIMIT 600",[]);
  const exports=await db("SELECT campaign_revision,state FROM pileheads_marketing_social_exports ORDER BY created_at DESC LIMIT 100",[]);
  return ok({emailEnabled:P.emailConfigured(env),bufferSources:Object.keys(P.bufferChannels(env)),deliveries,exports});
 }
 if(b.action==="marketing_dispatch_one"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  return dispatchOne(db,env,send);
 }
 if(!exact(b,["action","id"])||!P.uuid(b.id))return fail(400,"invalid_request");
 if(b.action==="marketing_queue_delivery"){
  if(!P.emailConfigured(env))return fail(503,"delivery_disabled");
  const rows=await db(QUEUE_SQL,[b.id,env.PILEHEAD_GROWTH_NOTICE_VERSION]);
  const count=Number(rows[0]?.queued||0);
  return count>0&&count<=50?response(201,{ok:true,queued:count}):fail(409,"requires_approved_preview_or_small_unqueued_audience");
 }
 if(b.action==="marketing_buffer_draft"){
  const channels=P.bufferChannels(env);if(!Object.keys(channels).length)return fail(503,"buffer_disabled");
  const sources=Object.keys(channels);
  const rows=await db(`WITH approved AS (
   SELECT id,content,source,medium,campaign FROM pileheads_marketing_campaigns
   WHERE id=$1 AND state='approved' AND workflow='social_post' AND source=ANY($2::text[]) FOR UPDATE
  ), claimed AS (
   INSERT INTO pileheads_marketing_social_exports(campaign_revision,state)
   SELECT id,'creating' FROM approved ON CONFLICT(campaign_revision) DO NOTHING RETURNING campaign_revision
  ) SELECT a.* FROM approved a JOIN claimed c ON c.campaign_revision=a.id`,[b.id,sources]);
  if(!rows.length)return fail(409,"not_approved_or_already_exported");
  const row=rows[0],link=P.ORIGIN+playHref("/play",attribution(row));
  let outcome;
  try{outcome=await buffer(env,channels[row.source],row.content+"\n\n"+link);}catch{outcome={state:"unknown"};}
  if(!["draft_created","rejected","unknown"].includes(outcome?.state)||outcome.state==="draft_created"&&!/^[A-Za-z0-9_-]{1,128}$/.test(outcome.providerId||""))outcome={state:"unknown"};
  await db("UPDATE pileheads_marketing_social_exports SET state=$2,provider_id=$3,finished_at=now() WHERE campaign_revision=$1 AND state='creating'",[b.id,outcome.state,outcome.state==="draft_created"?outcome.providerId:null]);
  return ok({state:outcome.state,published:false});
 }
 return fail(400,"unknown_action");
}
module.exports={dispatchAction,dispatchOne,removeByToken,QUEUE_SQL,CLAIM_SQL,PREPARE_SQL,SETTLE_SQL,CANCEL_SQL};
