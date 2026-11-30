"use strict";
const {qrCampaignId,partnerUrl}=require("../apps/web/lib/qr-links.cjs");
const {noticeValid}=require("./marketing-provider.cjs");
const exact=(b,k)=>b&&Object.keys(b).length===k.length&&k.every(x=>Object.hasOwn(b,x));
const reply=(status,body)=>({status,body});
const ok=b=>reply(200,{ok:true,...b});
const fail=(status,error)=>reply(status,{ok:false,error});
const ready=env=>Boolean(env.PILEHEAD_GROWTH_DATABASE_URL&&env.PILEHEAD_FUNNEL_SCHEMA_READY==="1"&&env.PILEHEAD_QR_FUNNEL_SCHEMA_READY==="1"&&env.PILEHEAD_QR_PARTNER_SCHEMA_READY==="1"&&noticeValid(env.PILEHEAD_GROWTH_NOTICE_VERSION));
const SQL=`SELECT c.id,c.label,c.source,c.archived_at,
 count(s.id)::integer AS sessions,
 count(s.id) FILTER(WHERE s.first_started)::integer AS starts,
 count(s.id) FILTER(WHERE s.first_completed)::integer AS completions,
 count(s.id) FILTER(WHERE s.rematch_started)::integer AS rematches
 FROM pileheads_qr_campaigns c LEFT JOIN pileheads_funnel_sessions s ON s.qr_campaign_id=c.id AND s.created_at>=now()-interval '30 days' AND s.notice_version=$1
 GROUP BY c.id ORDER BY c.created_at DESC,c.id LIMIT 101`;
async function qrAdminAction(db,env,b){
 if(b.action==="marketing_qr_list"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  if(!ready(env))return ok({available:false});
  const rows=await db(SQL,[env.PILEHEAD_GROWTH_NOTICE_VERSION]);
  if(rows.length>100)return fail(503,"campaign_limit");
  return ok({available:true,campaigns:rows.map(r=>({...r,url:partnerUrl(r.source,r.id)})),windowDays:30});
 }
 if(!ready(env))return fail(503,"disabled");
 if(b.action==="marketing_qr_create"){
  if(!exact(b,["action","id","label","source"])||!qrCampaignId(b.id)||!["retail_partner","creator_qr"].includes(b.source)||typeof b.label!=="string"||b.label!==b.label.trim()||b.label.length<1||b.label.length>100||/[@\x00-\x1f\x7f]|https?:|\+\d{5,}/i.test(b.label))return fail(400,"invalid_request");
  const rows=await db("INSERT INTO pileheads_qr_campaigns(id,label,source) SELECT $1,$2,$3 WHERE (SELECT count(*) FROM pileheads_qr_campaigns)<100 ON CONFLICT(id) DO NOTHING RETURNING id",[b.id,b.label,b.source]);
  return rows.length?ok({url:partnerUrl(b.source,b.id)}):fail(409,"exists_or_limit");
 }
 if(b.action==="marketing_qr_archive"){
  if(!exact(b,["action","id"])||!qrCampaignId(b.id))return fail(400,"invalid_request");
  const rows=await db("UPDATE pileheads_qr_campaigns SET archived_at=COALESCE(archived_at,now()) WHERE id=$1 RETURNING id",[b.id]);
  return rows.length?ok({}):fail(409,"not_found");
 }
 return fail(400,"invalid_request");
}
module.exports={qrAdminAction,SQL,ready};
