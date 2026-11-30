"use strict";
const {noticeValid}=require("./marketing-provider.cjs");
const {MEASUREMENT_SOURCES:SOURCES,MEASUREMENT_CAMPAIGNS:CAMPAIGNS,MEASUREMENT_MEDIUMS:MEDIUMS}=require("../apps/web/lib/growth-attribution.cjs");
const available=env=>env.PILEHEAD_FUNNEL_SCHEMA_READY==="1"&&!!env.PILEHEAD_GROWTH_DATABASE_URL&&noticeValid(env.PILEHEAD_GROWTH_NOTICE_VERSION);
const metric=(a,b)=>b>0?a/b:null;
const SQL=`SELECT COALESCE(source,'unknown') AS source,COALESCE(medium,'unknown') AS medium,COALESCE(campaign,'unknown') AS campaign,
 count(*)::integer AS sessions,
 count(*) FILTER(WHERE play_opened)::integer AS opened,
 count(*) FILTER(WHERE first_started)::integer AS started,
 count(*) FILTER(WHERE first_completed)::integer AS completed,
 count(*) FILTER(WHERE rematch_started)::integer AS rematches,
 count(*) FILTER(WHERE invite_copied)::integer AS invite_actions,
 count(*) FILTER(WHERE entry='invite')::integer AS invite_entries,
 count(*) FILTER(WHERE entry='invite' AND room_joined)::integer AS invite_joins,
 count(*) FILTER(WHERE result_shared)::integer AS result_shares
 FROM pileheads_funnel_sessions WHERE notice_version=$1 AND created_at>=now()-interval '30 days'
 GROUP BY source,medium,campaign ORDER BY sessions DESC,source,medium,campaign`;
function summarize(rows){
 const valid=(v,allowed)=>v==="unknown"||allowed.includes(v);
 const keys=["sessions","opened","started","completed","rematches","invite_actions","invite_entries","invite_joins","result_shares"];
 const groups=rows.map(r=>{
  if(!valid(r.source,SOURCES)||!valid(r.medium,MEDIUMS)||!valid(r.campaign,CAMPAIGNS)||keys.some(k=>!Number.isSafeInteger(r[k])||r[k]<0||r[k]>r.sessions)||r.completed>r.started||r.started>r.opened||r.rematches>r.completed||r.invite_joins>r.invite_entries)throw Error("invalid_aggregate");
  return {source:r.source,medium:r.medium,campaign:r.campaign,...Object.fromEntries(keys.map(k=>[k,r[k]])),completionRate:metric(r.completed,r.started),inviteJoinRate:metric(r.invite_joins,r.invite_entries)};
 });
 const referral=Object.fromEntries(keys.map(k=>[k,groups.filter(g=>g.source==="player_share"&&g.medium==="referral").reduce((n,g)=>n+g[k],0)]));
 return {groups,referral:{...referral,completionRate:metric(referral.completed,referral.started),inviteJoinRate:metric(referral.invite_joins,referral.invite_entries)}};
}
async function acquisitionReport(db,env){
 if(!available(env))return {status:200,body:{ok:true,available:false}};
 const result=summarize(await db(SQL,[env.PILEHEAD_GROWTH_NOTICE_VERSION]));
 return {status:200,body:{ok:true,available:true,windowDays:30,...result,limitations:["Only retained, opted-in sessions with current notice; not unique people, click counts or total traffic.","Invite actions include copy and successful native share; not proof of receipt.","Receiving invitation sessions and sender actions cannot be linked. Campaign labels are self-reported URL categories.","No causal or per-person attribution."]}};
}
module.exports={available,acquisitionReport,summarize,SQL};
