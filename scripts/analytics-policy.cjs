"use strict";
// Geography affects presentation only. It never grants permission to track.
// Quiet countries are a UX rollout, not a list of legal exemptions.
const QUIET=new Set(["US","CA","IL","AU","NZ"]);
const {BASE,METRICS:ALL_METRICS}=require("../apps/web/lib/aggregate-metrics.cjs");
const METRICS=new Set(ALL_METRICS);
// Same closed arrival-channel list as email capture (capture-core.cjs).
// Only these fixed categories may ever be stored; never a raw UTM value,
// URL, referrer, room code, or any other free-form input.
const CHANNELS=new Set(["instagram","facebook","reddit","tiktok","youtube","itch","direct","referral_room","other"]);
function policy(env,headers={},settings={}){
  const country=env.VERCEL==="1"&&env.VERCEL_ENV==="production"&&typeof headers["x-vercel-ip-country"]==="string"?headers["x-vercel-ip-country"]:"";
  const gpc=headers["sec-gpc"]==="1";
  return {banner:QUIET.has(country)?"quiet":"prompt",ga4:"opt-in",
    aggregate:!gpc&&env.VERCEL_ENV==="production"&&!!env.PILEHEAD_GROWTH_DATABASE_URL&&settings.approved===true&&settings.ready===true};
}
// Operator-owned policy in a dedicated singleton. No approval cache: an OFF
// change applies to the next request, including requests on warm instances.
const SETTINGS_SQL=`SELECT s.approved, EXISTS(
 SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
 JOIN pg_index i ON i.indrelid=t.oid
 WHERE n.nspname='public' AND t.relname='pileheads_aggregate_daily'
 AND has_table_privilege(current_user,t.oid,'SELECT')
 AND has_table_privilege(current_user,t.oid,'INSERT')
 AND has_table_privilege(current_user,t.oid,'UPDATE')
 AND i.indisunique AND i.indisvalid AND i.indpred IS NULL AND i.indexprs IS NULL
 AND (SELECT array_agg(a.attname ORDER BY k.ord)
 FROM unnest(i.indkey) WITH ORDINALITY AS k(attnum,ord)
 JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.attnum)
 IN (ARRAY['day','metric']::name[],ARRAY['day','metric','channel']::name[])
 AND EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=t.oid AND a.attname='hits' AND NOT a.attisdropped)
) AS ready FROM public.pileheads_aggregate_settings s WHERE s.singleton=true`;
async function settings(db,env){
  const unavailable={available:false,approved:false,ready:false};
  if(env.VERCEL_ENV!=="production"||!env.PILEHEAD_GROWTH_DATABASE_URL)return unavailable;
  try{const rows=await db(SETTINGS_SQL,[]);const row=rows?.[0];return row?{available:true,approved:row.approved===true,ready:row.ready===true}:unavailable;}
  catch{return unavailable;}
}
async function setApproved(db,env,approved){
  const state=await settings(db,env);
  if(!state.available||(approved&&!state.ready))return null;
  const rows=await db("UPDATE public.pileheads_aggregate_settings SET approved=$1 WHERE singleton=true RETURNING approved",[approved]);
  if(rows?.[0]?.approved!==approved)return null;
  return {...state,approved};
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
  // Direct callers choose the bucket; countAuto below picks it from the
  // detected schema so no flag has to be flipped after the migration.
  if(CHANNELS.has(channel)){
    await db("INSERT INTO pileheads_aggregate_daily(day,metric,channel,hits) VALUES((now() AT TIME ZONE 'UTC')::date,$1,$2,1) ON CONFLICT(day,metric,channel) DO UPDATE SET hits=pileheads_aggregate_daily.hits+1 WHERE pileheads_aggregate_daily.hits<100000",[metric,channel]);
  }else{
    await db("INSERT INTO pileheads_aggregate_daily(day,metric,hits) VALUES((now() AT TIME ZONE 'UTC')::date,$1,1) ON CONFLICT(day,metric) DO UPDATE SET hits=pileheads_aggregate_daily.hits+1 WHERE pileheads_aggregate_daily.hits<100000",[metric]);
  }
}
async function summary(db){
  const rows=await db("SELECT metric,sum(hits)::integer AS hits FROM pileheads_aggregate_daily WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY metric",[]);
  return Object.fromEntries([...BASE,...ALL_METRICS.filter(metric=>!BASE.includes(metric)&&rows.some(row=>row.metric===metric))].map(metric=>[metric,Number(rows.find(row=>row.metric===metric)?.hits||0)]));
}
async function summaryByChannel(db){
  const rows=await db("SELECT metric,channel,sum(hits)::integer AS hits FROM pileheads_aggregate_daily WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY metric,channel",[]);
  const out={};
  for(const metric of [...BASE,...ALL_METRICS.filter(metric=>!BASE.includes(metric)&&rows.some(row=>row.metric===metric))]){
    out[metric]=Object.fromEntries([...CHANNELS].map(channel=>[channel,Number(rows.find(row=>row.metric===metric&&row.channel===channel)?.hits||0)]));
  }
  return out;
}

// --- Automatic growth-v8 (channel) schema detection ---------------------
// No env flag: the running instance probes the catalog, caches the answer
// briefly, and switches paths by itself once the migration lands.
// Negative results expire fast so the migration is discovered within
// NEGATIVE_TTL_MS; positive results are stable, so they live longer.
const NEGATIVE_TTL_MS=30000;
const POSITIVE_TTL_MS=300000;
const DETECT_SQL=`SELECT (
  EXISTS(SELECT 1 FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='pileheads_aggregate_daily' AND column_name='channel')
  AND EXISTS(
    SELECT 1 FROM pg_index i
    JOIN pg_class t ON t.oid=i.indrelid
    JOIN pg_namespace n ON n.oid=t.relnamespace
    WHERE t.relname='pileheads_aggregate_daily' AND n.nspname=current_schema()
      AND i.indisunique AND i.indpred IS NULL AND i.indnatts=3
      AND (SELECT array_agg(a.attname ORDER BY k.ord)
             FROM unnest(i.indkey) WITH ORDINALITY AS k(attnum,ord)
             JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.attnum)
          = ARRAY['day','metric','channel']::name[])
) AS ready`;
const schemaCache=new WeakMap(); // db fn -> {ready,expiresAt,promise}
function schemaMismatch(error){
  // 42P10: no unique index matches ON CONFLICT. 42703: undefined column.
  // Both mean the single INSERT statement did not commit, so retrying once
  // on the other path cannot double-count.
  return !!error&&(error.code==="42P10"||error.code==="42703"||
    /no unique or exclusion constraint matching|column .* does not exist/i.test(String(error.message||"")));
}
async function detectChannelSchema(db,now=Date.now()){
  let entry=schemaCache.get(db);
  if(entry&&entry.ready!==undefined&&now<entry.expiresAt)return entry.ready;
  if(entry&&entry.promise)return entry.promise;
  const promise=(async()=>{
    try{
      const rows=await db(DETECT_SQL,[]);
      const ready=rows?.[0]?.ready===true;
      schemaCache.set(db,{ready,expiresAt:Date.now()+(ready?POSITIVE_TTL_MS:NEGATIVE_TTL_MS)});
      return ready;
    }catch(error){
      // Missing table means the aggregate schema is not there at all:
      // treat as not ready, briefly. Other failures are not cached, so a
      // transient DB error never pins the instance to the wrong path.
      if(error?.code==="42P01"){schemaCache.set(db,{ready:false,expiresAt:Date.now()+NEGATIVE_TTL_MS});return false;}
      schemaCache.delete(db);
      throw error;
    }
  })();
  schemaCache.set(db,{...(entry||{}),promise});
  try{return await promise;}finally{
    const current=schemaCache.get(db);
    if(current&&current.promise===promise)delete current.promise;
  }
}
function invalidateChannelSchema(db){schemaCache.delete(db);}
// Count one aggregate event, choosing legacy vs channel bucket from the
// detected schema. Migration race: if the cached answer is stale, the
// INSERT fails atomically with a schema-mismatch error (nothing committed),
// so invalidate, re-detect, and retry exactly once on the correct path.
async function countAuto(db,metric,channel){
  const safeChannel=CHANNELS.has(channel)?channel:"other";
  let ready;
  try{ready=await detectChannelSchema(db);}
  catch{ready=false;} // detection failure: legacy first, mismatch retry below covers post-migration
  try{
    await count(db,metric,ready?safeChannel:undefined);
  }catch(error){
    // Pre-growth-v12 schema: the channel column exists but its CHECK
    // constraint does not yet allow 'itch'. The INSERT failed atomically,
    // so counting that one event as 'other' (its historical bucket) cannot
    // double-count and keeps deploy-before-migration safe. Once the
    // constraint is expanded, 'itch' is stored distinctly; historical
    // 'other' rows are never reclassified.
    if(ready&&safeChannel==="itch"&&error?.code==="23514"){
      await count(db,metric,"other");return;
    }
    if(!schemaMismatch(error))throw error;
    // The mismatch itself proves the other schema is live, whatever a
    // re-probe would say mid-migration. Cache that and retry once there.
    schemaCache.set(db,{ready:!ready,expiresAt:Date.now()+(!ready?POSITIVE_TTL_MS:NEGATIVE_TTL_MS)});
    await count(db,metric,!ready?safeChannel:undefined);
  }
}
// Channel breakdown only when the schema supports it; null before the
// migration so the dashboard simply omits the section.
async function summaryByChannelAuto(db){
  let ready;
  try{ready=await detectChannelSchema(db);}catch{return null;}
  if(!ready)return null;
  try{return await summaryByChannel(db);}
  catch(error){
    if(!schemaMismatch(error))throw error;
    invalidateChannelSchema(db);
    return null;
  }
}
module.exports={policy,settings,setApproved,SETTINGS_SQL,validEvent,count,countAuto,summary,summaryByChannel,summaryByChannelAuto,detectChannelSchema,invalidateChannelSchema,schemaMismatch,CHANNELS,DETECT_SQL,NEGATIVE_TTL_MS,POSITIVE_TTL_MS};
