"use strict";

const {WORKFLOWS}=require("./marketing-policy.cjs");
const {marketingOperation}=require("./marketing-operations.cjs");
const {dispatchAction}=require("./marketing-dispatch.cjs");
const P=require("./marketing-provider.cjs");
const {weeklyReport}=require("./marketing-report.cjs");
const {acquisitionReport}=require("./marketing-acquisition.cjs");
const {qrAdminAction}=require("./qr-admin.cjs");
const {planningAction}=require("./marketing-planning.cjs");
const exact=(value,keys)=>value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const response=(status,body)=>({status,body});
const fail=(status,error)=>response(status,{ok:false,error});

// Called only after same-origin POST and the existing growth operator gate.
// Route-specific actions enforce their own schema/consent/provider gates.
// A preview candidate is not a permission to send.
async function marketingAdminAction(db,env,body){
  const enabled=env.PILEHEAD_MARKETING_PREVIEW_ENABLED==="1"&&!!env.PILEHEAD_GROWTH_DATABASE_URL&&/^[a-zA-Z0-9._-]{1,40}$/.test(env.PILEHEAD_GROWTH_NOTICE_VERSION||"");
  if(body?.action==="marketing_status"){
    if(!exact(body,["action"]))return fail(400,"invalid_request");
    return response(200,{ok:true,previewEnabled:enabled,workspaceEnabled:env.PILEHEAD_MARKETING_WORKSPACE_ENABLED==="1"&&env.PILEHEAD_MARKETING_SCHEMA_READY==="1"&&!!env.PILEHEAD_GROWTH_DATABASE_URL,deliveryEnabled:P.emailConfigured(env),deliverySchemaReady:P.schemaReady(env),planningReady:env.PILEHEAD_MARKETING_PLANNING_SCHEMA_READY==="1"&&env.PILEHEAD_MARKETING_SCHEMA_READY==="1"&&env.PILEHEAD_MARKETING_WORKSPACE_ENABLED==="1",
      workflows:Object.entries(WORKFLOWS).map(([id,w])=>({id,channel:w.channel,purpose:w.purpose,state:id==="deck_update"&&P.emailConfigured(env)?"gated_delivery":id==="social_post"&&Object.keys(P.bufferChannels(env)).length?"draft_export":id==="weekly_digest"&&env.PILEHEAD_FUNNEL_SCHEMA_READY==="1"?"aggregate_report":id==="first_game"||id==="friend_invite"?"existing_local_ux":w.deferred?"planned":id==="deck_launch"?"commerce_gated":enabled?"preview_only":"disabled"}))});
  }
  if(["marketing_delivery_status","marketing_dispatch_one","marketing_queue_delivery","marketing_buffer_draft"].includes(body?.action))return dispatchAction(db,env,body);
  if(["marketing_qr_list","marketing_qr_create","marketing_qr_archive"].includes(body?.action))return qrAdminAction(db,env,body);
  if(body?.action==="marketing_acquisition"){if(!exact(body,["action"]))return fail(400,"invalid_request");return acquisitionReport(db,env);}
  if(["marketing_planning_list","marketing_experiment_create","marketing_experiment_state","marketing_experiment_report","marketing_partner_create","marketing_partner_update"].includes(body?.action))return planningAction(db,env,body);
  if(body?.action==="marketing_report"){
    if(!exact(body,["action"]))return fail(400,"invalid_request");
    return weeklyReport(db,env);
  }
  if(["marketing_list","marketing_create","marketing_approve","marketing_archive","marketing_enqueue","marketing_run"].includes(body?.action))return marketingOperation(db,env,body);
  if(!exact(body,["action","workflow"])||body.action!=="marketing_preview"||body.workflow!=="deck_update")return fail(400,"invalid_request");
  if(!enabled)return fail(503,"preview_disabled");
  const rows=await db("SELECT count(*)::text AS candidates FROM pileheads_waitlist WHERE confirmed_at IS NOT NULL AND notice_version=$1",[env.PILEHEAD_GROWTH_NOTICE_VERSION]);
  const count=Number(rows[0]?.candidates);
  if(!Number.isSafeInteger(count)||count<0)return fail(503,"unavailable");
  return response(200,{ok:true,workflow:"deck_update",candidateCount:count,deliveryEnabled:false,limitations:["Confirmed deck-update requests with the current notice version only.","Suppression, content approval, frequency, and delivery eligibility have not been evaluated.","No messages were queued or sent."]});
}
module.exports={marketingAdminAction};
