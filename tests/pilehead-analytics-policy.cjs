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
