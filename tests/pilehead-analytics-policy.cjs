"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const A=require("../scripts/analytics-policy.cjs");
const prod={VERCEL:"1",VERCEL_ENV:"production"};
test("regional presentation never grants GA4 consent",()=>{
 for(const country of ["US","CA","IL","AU","NZ"])assert.deepEqual(A.policy(prod,{"x-vercel-ip-country":country}),{banner:"quiet",ga4:"opt-in",aggregate:false});
 for(const country of ["DE","FR","GB","CH","NO","", "XX","US,DE"])assert.equal(A.policy(prod,{"x-vercel-ip-country":country}).banner,"prompt");
 assert.equal(A.policy({},{"x-vercel-ip-country":"US"}).banner,"prompt");
});
test("aggregate activation requires approval, migration and DB; GPC overrides",()=>{
 const approved={...prod,PILEHEAD_AGGREGATE_ANALYTICS_APPROVED:"1",PILEHEAD_AGGREGATE_SCHEMA_READY:"1",PILEHEAD_GROWTH_DATABASE_URL:"mock"};
 assert.equal(A.policy(approved).aggregate,true);
 for(const key of ["PILEHEAD_AGGREGATE_ANALYTICS_APPROVED","PILEHEAD_AGGREGATE_SCHEMA_READY","PILEHEAD_GROWTH_DATABASE_URL"])assert.equal(A.policy({...approved,[key]:undefined}).aggregate,false);
 assert.equal(A.policy(approved,{"sec-gpc":"1"}).aggregate,false);
});
test("bounded metric contract and only aggregate SQL",async()=>{
 assert.equal(A.validEvent({action:"aggregate_event",metric:"home_view"}),true);
 assert.equal(A.validEvent({action:"aggregate_event",metric:"game_started",channel:"reddit"}),true);
 for(const b of [{action:"aggregate_event",metric:"private"},{action:"aggregate_event",metric:"home_view",room:"secret"},{action:"aggregate_event",metric:"game_started",channel:"utm_source=reddit"},{action:"aggregate_event",metric:"game_started",channel:"https://reddit.com/r/playmygame"},null])assert.equal(A.validEvent(b),false);
 const calls=[];await A.count(async(q,p)=>calls.push([q,p]),"home_view");
 assert.deepEqual(calls[0][1],["home_view"]);
 assert.match(calls[0][0],/ON CONFLICT\(day,metric\)/);
 assert.deepEqual(await A.summary(async()=>[{metric:"home_view",hits:12}]),{home_view:12,deck_view:0,rules_view:0,game_started:0,game_completed:0});
});
test("channel counting uses closed categories only",async()=>{
 const calls=[];await A.count(async(q,p)=>calls.push([q,p]),"game_started","reddit");
 assert.deepEqual(calls[0][1],["game_started","reddit"]);
 assert.match(calls[0][0],/ON CONFLICT\(day,metric,channel\)/);
 const byChannel=await A.summaryByChannel(async()=>[{metric:"game_started",channel:"reddit",hits:7},{metric:"game_completed",channel:"reddit",hits:4}]);
 assert.equal(byChannel.game_started.reddit,7);
 assert.equal(byChannel.game_completed.reddit,4);
 assert.equal(byChannel.game_started.instagram,0);
 assert.deepEqual(Object.keys(byChannel.game_started).sort(),["direct","facebook","instagram","other","reddit","referral_room","tiktok","youtube"]);
});

test("countAuto detects schema, caches, and survives migration transition",async()=>{
  // Fake DB whose schema flips when state.migrated changes; INSERTs enforce
  // the matching unique index like Postgres (42P10 / 42703, nothing commits).
  const state={migrated:false,probes:0,rows:new Map(),failNextProbe:false};
  const db=async(q,p)=>{
    if(q===A.DETECT_SQL){state.probes++;if(state.failNextProbe){state.failNextProbe=false;throw Object.assign(Error("conn reset"),{code:"08006"});}return[{ready:state.migrated}];}
    const channelPath=q.includes("(day,metric,channel");
    if(channelPath&&!state.migrated)throw Object.assign(Error('column "channel" does not exist'),{code:"42703"});
    if(!channelPath&&state.migrated)throw Object.assign(Error("no unique or exclusion constraint matching the ON CONFLICT specification"),{code:"42P10"});
    const key=channelPath?p.join("|"):p[0]+"|legacy";
    state.rows.set(key,(state.rows.get(key)||0)+1);return[];
  };
  // Pre-migration: legacy bucket, channel discarded, probe cached.
  await A.countAuto(db,"game_started","reddit");
  await A.countAuto(db,"game_started","reddit");
  assert.equal(state.rows.get("game_started|legacy"),2);
  assert.equal(state.probes,1);
  assert.equal(await A.summaryByChannelAuto(db),null);
  // Migration lands while negative cache is stale: first insert mismatches
  // atomically, retries once on channel path, counted exactly once.
  state.migrated=true;
  await A.countAuto(db,"game_started","reddit");
  assert.equal(state.rows.get("game_started|reddit"),1);
  assert.equal(state.rows.get("game_started|legacy"),2);
  // Now cached positive: direct channel counting, no extra probes.
  const probesBefore=state.probes;
  await A.countAuto(db,"game_completed","reddit");
  await A.countAuto(db,"game_completed"); // old client, no channel -> other
  assert.equal(state.rows.get("game_completed|reddit"),1);
  assert.equal(state.rows.get("game_completed|other"),1);
  assert.equal(state.probes,probesBefore);
  // Concurrent requests share one probe after invalidation.
  A.invalidateChannelSchema(db);
  await Promise.all(Array.from({length:10},()=>A.countAuto(db,"home_view","direct")));
  assert.equal(state.rows.get("home_view|direct"),10);
  assert.equal(state.probes,probesBefore+1);
});
test("detection failure is not cached and counting still works both ways",async()=>{
  const state={migrated:true,rows:new Map()};
  let probeFails=true;
  const db=async(q,p)=>{
    if(q===A.DETECT_SQL){if(probeFails){probeFails=false;throw Object.assign(Error("timeout"),{code:"57014"});}return[{ready:state.migrated}];}
    const channelPath=q.includes("(day,metric,channel");
    if(!channelPath&&state.migrated)throw Object.assign(Error("no unique or exclusion constraint matching"),{code:"42P10"});
    const key=channelPath?p.join("|"):p[0]+"|legacy";
    state.rows.set(key,(state.rows.get(key)||0)+1);return[];
  };
  // Probe fails post-migration: legacy attempt mismatches, retry channel.
  await A.countAuto(db,"game_started","reddit");
  assert.equal(state.rows.get("game_started|reddit"),1);
  // Hard DB failure on insert propagates, no phantom retry double-count.
  const down=async(q)=>{if(q===A.DETECT_SQL)return[{ready:false}];throw Object.assign(Error("db down"),{code:"08006"});};
  await assert.rejects(()=>A.countAuto(down,"game_started","reddit"),/db down/);
  assert.equal(A.schemaMismatch(Object.assign(Error("x"),{code:"42P10"})),true);
  assert.equal(A.schemaMismatch(Object.assign(Error("x"),{code:"08006"})),false);
});
