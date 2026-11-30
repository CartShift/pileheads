"use strict";
const P=require("./marketing-provider.cjs");
const {emailAddress}=require("../scripts/growth-core.cjs");
const EVENTS=["email.delivered","email.bounced","email.complained","email.suppressed"];
function senderAddress(value){
 if(typeof value!=="string"||value.length>320)return null;
 const match=value.match(/<([^<>]+)>$/);return emailAddress(match?match[1]:value);
}
async function applyWebhook(db,env,event,eventId){
 if(!EVENTS.includes(event?.type))return {status:200};
 const data=event.data;
 if(!P.brandSender(env.PILEHEAD_MARKETING_FROM)||senderAddress(data?.from)!==env.PILEHEAD_MARKETING_FROM)return {status:200};
 if(!P.uuid(data?.email_id)||!Array.isArray(data.to)||data.to.length!==1||!emailAddress(data.to[0]))return {status:400};
 const email=emailAddress(data.to[0]),kind=event.type;
 // Insert receipt only for a matching message. The receipt and any suppression
 // or removal share one transaction. Duplicate event IDs have no effect.
 const rows=await db(`WITH matched AS MATERIALIZED (
  SELECT id,email FROM pileheads_marketing_deliveries WHERE provider_id=$1 AND email=$2
 ), recorded AS (
  INSERT INTO pileheads_marketing_provider_events(event_id,kind)
  SELECT $3,$4 FROM matched ON CONFLICT(event_id) DO NOTHING RETURNING event_id
 ), delivered AS (
  UPDATE pileheads_marketing_deliveries j SET delivered_at=COALESCE(j.delivered_at,now())
  FROM matched m WHERE j.id=m.id AND $4='email.delivered' AND EXISTS(SELECT 1 FROM recorded) RETURNING j.id
 ), suppressed AS (
  INSERT INTO pileheads_marketing_suppression(email,reason)
  SELECT email,$4 FROM matched WHERE $4<>'email.delivered' AND EXISTS(SELECT 1 FROM recorded)
  ON CONFLICT(email) DO NOTHING RETURNING email
 ), removed AS (
  DELETE FROM pileheads_waitlist w USING matched m WHERE w.email=m.email AND $4<>'email.delivered' AND EXISTS(SELECT 1 FROM recorded) RETURNING w.email
 ) SELECT EXISTS(SELECT 1 FROM matched) AS matched,
 EXISTS(SELECT 1 FROM pileheads_marketing_provider_events WHERE event_id=$3) AS already_seen`,[data.email_id,email,eventId,kind]);
 if(rows[0]?.matched||rows[0]?.already_seen)return {status:200};
 // Provider may notify before its API response is committed. Retry only when
 // a relevant unresolved send exists, never suppress an unrelated sender.
 const pending=await db("SELECT 1 FROM pileheads_marketing_deliveries WHERE email=$1 AND state IN ('sending','unknown') LIMIT 1",[email]);
 return {status:pending.length?503:200};
}
module.exports={applyWebhook};
