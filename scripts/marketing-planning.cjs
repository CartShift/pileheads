"use strict";
const {SOURCES}=require("../apps/web/lib/growth-attribution.cjs");
const {available}=require("./marketing-acquisition.cjs");
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const text=(v,max,empty=false)=>typeof v==="string"&&v===v.trim()&&v.length<=max&&(empty||v.length>0)&&!/[\x00-\x1f\x7f]/.test(v);
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const METRICS=["start_rate","completion_rate","invite_join_rate"];
const CHANNELS=["instagram","tiktok","youtube","community","retail","other"];
const STAGES=["research","reviewed","conversation","pilot","active","closed"];
const reply=(status,body)=>({status,body});
const ok=(b={})=>reply(200,{ok:true,...b});
const fail=(s,error)=>reply(s,{ok:false,error});
const MIN_SAMPLE=20;
const PLANS="id,title,hypothesis,metric,source_a,source_b,starts_on,ends_on,state";
const PARTNERS="id,brand,channel,stage,next_action,updated_at";
const COMPARE_SQL=`SELECT source,
 count(*) FILTER(WHERE play_opened)::integer AS opened,
 count(*) FILTER(WHERE first_started)::integer AS started,
 count(*) FILTER(WHERE first_completed)::integer AS completed,
 count(*) FILTER(WHERE entry='invite')::integer AS invite_entries,
 count(*) FILTER(WHERE entry='invite' AND room_joined)::integer AS invite_joins
 FROM pileheads_funnel_sessions
 WHERE notice_version=$1 AND source IN ($2,$3)
 AND created_at>=($4::date::timestamp AT TIME ZONE 'UTC') AND created_at<($5::date::timestamp AT TIME ZONE 'UTC')
 GROUP BY source`;
function compare(plan,rows){
 const pair=plan.metric==="start_rate"?["started","opened"]:plan.metric==="completion_rate"?["completed","started"]:["invite_joins","invite_entries"];
 const arms=[plan.source_a,plan.source_b].map(source=>{
  const r=rows.find(x=>x.source===source),numerator=r?.[pair[0]]??0,denominator=r?.[pair[1]]??0;
  if(!Number.isSafeInteger(numerator)||!Number.isSafeInteger(denominator)||numerator<0||denominator<numerator)throw Error("invalid_aggregate");
  return {source,numerator,denominator,rate:denominator?numerator/denominator:null};
 });
 return {arms,enoughObservations:arms.every(a=>a.denominator>=MIN_SAMPLE),minimumPerArm:MIN_SAMPLE,method:"observational_source_comparison",causal:false};
}
async function planningAction(db,env,b){
 if(env.PILEHEAD_MARKETING_WORKSPACE_ENABLED!=="1"||env.PILEHEAD_MARKETING_SCHEMA_READY!=="1"||env.PILEHEAD_MARKETING_PLANNING_SCHEMA_READY!=="1"||!env.PILEHEAD_GROWTH_DATABASE_URL)return fail(503,"planning_disabled");
 if(b.action==="marketing_planning_list"){
  if(!exact(b,["action"]))return fail(400,"invalid_request");
  const experiments=await db("SELECT "+PLANS+" FROM pileheads_marketing_experiments ORDER BY created_at DESC,id LIMIT 100",[]);
  const partners=await db("SELECT "+PARTNERS+" FROM pileheads_marketing_partners ORDER BY updated_at DESC,id LIMIT 100",[]);
  return ok({experiments,partners,limit:100});
 }
 if(b.action==="marketing_experiment_create"){
  const now=new Date().toISOString().slice(0,10);
  if(!exact(b,["action","id","title","hypothesis","metric","sourceA","sourceB","startsOn","endsOn"])||!uuid(b.id)||!text(b.title,100)||!text(b.hypothesis,500)||!METRICS.includes(b.metric)||!SOURCES.includes(b.sourceA)||!SOURCES.includes(b.sourceB)||b.sourceA===b.sourceB||!date(b.startsOn)||!date(b.endsOn)||b.startsOn<now||Date.parse(b.endsOn)-Date.parse(b.startsOn)<=0||Date.parse(b.endsOn)-Date.parse(b.startsOn)>30*86400000||Date.parse(b.startsOn)-Date.parse(now)>90*86400000)return fail(400,"invalid_request");
  const rows=await db("INSERT INTO pileheads_marketing_experiments(id,title,hypothesis,metric,source_a,source_b,starts_on,ends_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING RETURNING id",[b.id,b.title,b.hypothesis,b.metric,b.sourceA,b.sourceB,b.startsOn,b.endsOn]);
  return rows.length?reply(201,{ok:true}):fail(409,"exists");
 }
 if(b.action==="marketing_experiment_state"){
  const transitions={planned:["running","archived"],running:["closed","archived"],closed:["archived"]};
  if(!exact(b,["action","id","from","to"])||!uuid(b.id)||typeof b.from!=="string"||!Object.hasOwn(transitions,b.from)||!transitions[b.from].includes(b.to))return fail(400,"invalid_request");
  const rows=await db("UPDATE pileheads_marketing_experiments SET state=$3 WHERE id=$1 AND state=$2 AND ($3<>'running' OR (starts_on<=(now() AT TIME ZONE 'UTC')::date AND ends_on>(now() AT TIME ZONE 'UTC')::date)) AND ($3<>'closed' OR ends_on<=(now() AT TIME ZONE 'UTC')::date) RETURNING id",[b.id,b.from,b.to]);
  return rows.length?ok():fail(409,"state_changed");
 }
 if(b.action==="marketing_experiment_report"){
  if(!exact(b,["action","id"])||!uuid(b.id))return fail(400,"invalid_request");
  if(!available(env))return ok({available:false});
  const rows=await db("SELECT "+PLANS+", starts_on::text AS start_text, ends_on::text AS end_text FROM pileheads_marketing_experiments WHERE id=$1 AND state IN ('running','closed')",[b.id]);
  if(!rows.length)return fail(409,"not_running_or_closed");
  const plan=rows[0],today=new Date().toISOString().slice(0,10);
  if(Date.now()-Date.parse(plan.start_text)>30*86400000)return ok({available:false,reason:"retention_window"});
  const data=await db(COMPARE_SQL,[env.PILEHEAD_GROWTH_NOTICE_VERSION,plan.source_a,plan.source_b,plan.start_text,plan.end_text]);
  return ok({available:true,...compare(plan,data),partial:today<plan.end_text});
 }
 if(b.action==="marketing_partner_create"){
  if(!exact(b,["action","id","brand","channel","nextAction"])||!uuid(b.id)||!text(b.brand,100)||!CHANNELS.includes(b.channel)||!text(b.nextAction,300,true)||/@|https?:|\+\d{5,}/i.test(b.brand+" "+b.nextAction))return fail(400,"invalid_request");
  const rows=await db("INSERT INTO pileheads_marketing_partners(id,brand,channel,next_action) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING RETURNING id",[b.id,b.brand,b.channel,b.nextAction]);
  return rows.length?reply(201,{ok:true}):fail(409,"exists");
 }
 if(b.action==="marketing_partner_update"){
  if(!exact(b,["action","id","from","to","nextAction"])||!uuid(b.id)||!STAGES.includes(b.from)||!STAGES.includes(b.to)||!text(b.nextAction,300,true)||/@|https?:|\+\d{5,}/i.test(b.nextAction))return fail(400,"invalid_request");
  const rows=await db("UPDATE pileheads_marketing_partners SET stage=$3,next_action=$4,updated_at=now() WHERE id=$1 AND stage=$2 RETURNING id",[b.id,b.from,b.to,b.nextAction]);
  return rows.length?ok():fail(409,"state_changed");
 }
 return fail(400,"unknown_action");
}
module.exports={planningAction,compare,COMPARE_SQL,METRICS,STAGES,CHANNELS};
