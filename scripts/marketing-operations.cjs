"use strict";
const crypto=require("node:crypto");
const {validCampaignAttribution,campaignUrl}=require("./marketing-attribution.cjs");
const exact=(value,keys)=>value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const result=(status,body)=>({status,body});
const ok=(body={})=>result(200,{ok:true,...body});
const fail=(status,error)=>result(status,{ok:false,error});
const safeText=(v,max)=>typeof v==="string"&&v===v.trim()&&v.length>=1&&v.length<=max&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(v);
const noticeValid=v=>typeof v==="string"&&/^[a-zA-Z0-9._-]{1,40}$/.test(v);
function validDraft(b,now=Date.now()){
 const fields=["action","id","workflow","title","content","source","medium","campaign","scheduledFor"];
 if(b&&Object.hasOwn(b,"creativeFingerprint"))fields.push("creativeFingerprint");
 if(!exact(b,fields)||!uuid(b.id)||!["deck_update","social_post"].includes(b.workflow)||!safeText(b.title,100)||/[\r\n]/.test(b.title)||!safeText(b.content,1600))return false;
 if(!validCampaignAttribution(b)||Buffer.byteLength(b.content,"utf8")>2800)return false;
 if(Object.hasOwn(b,"creativeFingerprint")&&(b.workflow!=="social_post"||typeof b.creativeFingerprint!=="string"||!/^[a-f0-9]{64}$/.test(b.creativeFingerprint)))return false;
 if(typeof b.scheduledFor!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(b.scheduledFor))return false;
 const t=Date.parse(b.scheduledFor);return Number.isFinite(t)&&new Date(t).toISOString()===b.scheduledFor&&t>=now-300000&&t<=now+366*86400000;
}
const COLUMNS="id,workflow,title,content,source,medium,campaign,creative_fingerprint,scheduled_for,state,created_at,approved_at";
const JOB_COLUMNS="id,campaign_revision,workflow,state,due_at,candidate_count,created_at,finished_at";
// Lock campaigns first in both archive and worker paths. A single atomic
// statement both claims and completes aggregate work; no network I/O or lease
// expiry needed. Old-notice jobs are cancelled, never silently reinterpreted.
const RUN_SQL=`WITH selected AS MATERIALIZED (
 SELECT c.id FROM pileheads_marketing_campaigns c
 JOIN pileheads_marketing_preview_jobs j ON j.campaign_revision=c.id
 WHERE c.state='approved' AND j.state='queued' AND j.due_at<=now()
 ORDER BY j.due_at,j.id LIMIT 5 FOR UPDATE OF c SKIP LOCKED
), audience AS MATERIALIZED (
 SELECT count(*) AS n FROM pileheads_waitlist WHERE confirmed_at IS NOT NULL AND notice_version=$1
), updated AS (
 UPDATE pileheads_marketing_preview_jobs j
 SET state=CASE WHEN j.notice_version=$1 THEN 'completed' ELSE 'cancelled' END,
 candidate_count=CASE WHEN j.notice_version=$1 THEN (SELECT n FROM audience) ELSE NULL END,
 finished_at=now()
 FROM selected s WHERE j.campaign_revision=s.id AND j.state='queued'
 RETURNING j.id,j.state
) SELECT id,state FROM updated`;
async function marketingOperation(db,env,b){
 if(env.PILEHEAD_MARKETING_WORKSPACE_ENABLED!=="1"||env.PILEHEAD_MARKETING_SCHEMA_READY!=="1"||!env.PILEHEAD_GROWTH_DATABASE_URL)return fail(503,"workspace_disabled");
 const notice=env.PILEHEAD_GROWTH_NOTICE_VERSION;
 if(b.action==="marketing_list"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  const campaigns=await db("SELECT "+COLUMNS+" FROM pileheads_marketing_campaigns ORDER BY created_at DESC,id LIMIT 100",[]);
  const jobs=await db("SELECT "+JOB_COLUMNS+" FROM pileheads_marketing_preview_jobs ORDER BY created_at DESC,id LIMIT 100",[]);
  return ok({campaigns:campaigns.map(c=>({...c,url:campaignUrl(c)})),jobs,limit:100,deliveryEnabled:false});
 }
 if(b.action==="marketing_create"){
  if(!validDraft(b))return fail(400,"invalid_request");
  // A retry never overwrites an immutable revision. The caller must reload
  // after an ambiguous response, not generate a fresh UUID and retry blindly.
  const rows=await db("INSERT INTO pileheads_marketing_campaigns(id,workflow,title,content,source,medium,campaign,scheduled_for,creative_fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING RETURNING id",[b.id,b.workflow,b.title,b.content,b.source,b.medium,b.campaign,b.scheduledFor,b.creativeFingerprint??null]);
  return rows.length?result(201,{ok:true,id:b.id}):fail(409,"revision_exists");
 }
 if(b.action==="marketing_run"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  if(env.PILEHEAD_MARKETING_PREVIEW_ENABLED!=="1"||!noticeValid(notice))return fail(503,"preview_disabled");
  const rows=await db(RUN_SQL,[notice]);
  return ok({processed:rows.length,completed:rows.filter(r=>r.state==="completed").length,cancelled:rows.filter(r=>r.state==="cancelled").length,deliveryEnabled:false});
 }
 if(!exact(b,["action","id"])||!uuid(b.id))return fail(400,"invalid_request");
 if(b.action==="marketing_approve"){
  const rows=await db("UPDATE pileheads_marketing_campaigns SET state='approved',approved_at=now() WHERE id=$1 AND state='draft' RETURNING id",[b.id]);
  return rows.length?ok():fail(409,"invalid_state");
 }
 if(b.action==="marketing_archive"){
  const rows=await db(`WITH archived AS (
   UPDATE pileheads_marketing_campaigns SET state='archived' WHERE id=$1 AND state IN ('draft','approved') RETURNING id
  ), cancelled AS (
   UPDATE pileheads_marketing_preview_jobs j SET state='cancelled',finished_at=now()
   FROM archived a WHERE j.campaign_revision=a.id AND j.state='queued' RETURNING j.id
  ) SELECT id FROM archived`,[b.id]);
  return rows.length?ok():fail(409,"invalid_state");
 }
 if(b.action==="marketing_enqueue"){
  if(env.PILEHEAD_MARKETING_PREVIEW_ENABLED!=="1"||!noticeValid(notice))return fail(503,"preview_disabled");
  // Lock the parent so an archive cannot race the creation of a new job.
  const rows=await db(`WITH approved AS (
   SELECT id,scheduled_for FROM pileheads_marketing_campaigns
   WHERE id=$1 AND state='approved' AND workflow='deck_update' FOR UPDATE
  ) INSERT INTO pileheads_marketing_preview_jobs(id,campaign_revision,workflow,notice_version,due_at)
   SELECT $2,id,'deck_update',$3,scheduled_for FROM approved
   ON CONFLICT(campaign_revision) DO NOTHING RETURNING id`,[b.id,crypto.randomUUID(),notice]);
  return rows.length?result(201,{ok:true,id:rows[0].id}):fail(409,"not_approved_or_already_queued");
 }
 return fail(400,"unknown_action");
}
module.exports={marketingOperation,validDraft,campaignUrl,RUN_SQL};
