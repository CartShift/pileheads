"use strict";
// Geography affects presentation only. It never grants permission to track.
// Quiet countries are a UX rollout, not a list of legal exemptions.
const QUIET=new Set(["US","CA","IL","AU","NZ"]);
const METRICS=new Set(["home_view","deck_view","rules_view","game_started","game_completed"]);
// Same closed arrival-channel list as email capture (capture-core.cjs).
// Only these fixed categories may ever be stored; never a raw UTM value,
// URL, referrer, room code, or any other free-form input.
const CHANNELS=new Set(["instagram","facebook","reddit","tiktok","youtube","direct","referral_room","other"]);
function policy(env,headers={}){
  const country=env.VERCEL==="1"&&env.VERCEL_ENV==="production"&&typeof headers["x-vercel-ip-country"]==="string"?headers["x-vercel-ip-country"]:"";
  const gpc=headers["sec-gpc"]==="1";
  return {banner:QUIET.has(country)?"quiet":"prompt",ga4:"opt-in",
    aggregate:!gpc&&env.PILEHEAD_AGGREGATE_ANALYTICS_APPROVED==="1"&&env.PILEHEAD_AGGREGATE_SCHEMA_READY==="1"&&!!env.PILEHEAD_GROWTH_DATABASE_URL};
}
function validEvent(body){
  if(!body||typeof body!=="object"||Array.isArray(body)||body.action!=="aggregate_event"||!METRICS.has(body.metric))return false;
  const keys=Object.keys(body).sort().join(",");
  if(keys==="action,metric")return true;
  return keys==="action,channel,metric"&&CHANNELS.has(body.channel);
}
async function count(db,metric,channel){
  // No event rows, IDs, geography, URLs, IP, referrer, or user agent.
  // Limit each daily bucket to bound write volume effects; counts are not fraud-proof.
  // Channel counting only after db/growth-v8-aggregate-channel.sql; the
  // caller passes channel only when that schema flag is set, otherwise the
  // validated channel is discarded and the legacy bucket is used.
  if(CHANNELS.has(channel)){
    await db("INSERT INTO pileheads_aggregate_daily(day,metric,channel,hits) VALUES((now() AT TIME ZONE 'UTC')::date,$1,$2,1) ON CONFLICT(day,metric,channel) DO UPDATE SET hits=pileheads_aggregate_daily.hits+1 WHERE pileheads_aggregate_daily.hits<100000",[metric,channel]);
  }else{
    await db("INSERT INTO pileheads_aggregate_daily(day,metric,hits) VALUES((now() AT TIME ZONE 'UTC')::date,$1,1) ON CONFLICT(day,metric) DO UPDATE SET hits=pileheads_aggregate_daily.hits+1 WHERE pileheads_aggregate_daily.hits<100000",[metric]);
  }
}
async function summary(db){
  const rows=await db("SELECT metric,sum(hits)::integer AS hits FROM pileheads_aggregate_daily WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY metric",[]);
  return Object.fromEntries([...METRICS].map(metric=>[metric,Number(rows.find(row=>row.metric===metric)?.hits||0)]));
}
async function summaryByChannel(db){
  const rows=await db("SELECT metric,channel,sum(hits)::integer AS hits FROM pileheads_aggregate_daily WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY metric,channel",[]);
  const out={};
  for(const metric of METRICS){
    out[metric]=Object.fromEntries([...CHANNELS].map(channel=>[channel,Number(rows.find(row=>row.metric===metric&&row.channel===channel)?.hits||0)]));
  }
  return out;
}
module.exports={policy,validEvent,count,summary,summaryByChannel,CHANNELS};
