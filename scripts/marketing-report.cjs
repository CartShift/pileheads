"use strict";
const {noticeValid}=require("./marketing-provider.cjs");
const SQL=`WITH bounds AS (
 SELECT date_trunc('week',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS current_start
), periods AS (
 SELECT 'last_complete_week' AS period,current_start-interval '7 days' AS starts,current_start AS ends FROM bounds
 UNION ALL SELECT 'previous_complete_week',current_start-interval '14 days',current_start-interval '7 days' FROM bounds
) SELECT p.period,p.starts,p.ends,
 count(s.id)::integer AS sessions,
 count(s.id) FILTER(WHERE s.play_opened)::integer AS opened,
 count(s.id) FILTER(WHERE s.first_started)::integer AS started,
 count(s.id) FILTER(WHERE s.first_completed)::integer AS completed,
 count(s.id) FILTER(WHERE s.rematch_started)::integer AS rematches,
 count(s.id) FILTER(WHERE s.invite_copied)::integer AS invite_copies,
 count(s.id) FILTER(WHERE s.result_shared)::integer AS shares
 FROM periods p LEFT JOIN pileheads_funnel_sessions s ON s.created_at>=p.starts AND s.created_at<p.ends AND s.notice_version=$1
 GROUP BY p.period,p.starts,p.ends ORDER BY p.starts DESC`;
const ratio=(a,b)=>b>0?a/b:null;
async function weeklyReport(db,env){
 if(env.PILEHEAD_FUNNEL_SCHEMA_READY!=="1"||!env.PILEHEAD_GROWTH_DATABASE_URL||!noticeValid(env.PILEHEAD_GROWTH_NOTICE_VERSION))return {status:200,body:{ok:true,available:false,reason:"funnel_not_configured"}};
 const rows=await db(SQL,[env.PILEHEAD_GROWTH_NOTICE_VERSION]);
 const weeks=rows.map(r=>({period:r.period,starts:r.starts,ends:r.ends,sessions:r.sessions,opened:r.opened,started:r.started,completed:r.completed,rematches:r.rematches,inviteCopies:r.invite_copies,shares:r.shares,
 startRate:ratio(r.started,r.opened),completionRate:ratio(r.completed,r.started),rematchRate:ratio(r.rematches,r.completed)}));
 return {status:200,body:{ok:true,available:true,weeks,limitations:["Complete UTC weeks; current notice version only.","Opted-in temporary sessions, not unique players or total traffic.","Recent sessions may be deleted or withdrawn; no retention or causal claims."]}};
}
module.exports={weeklyReport,SQL};
