"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto");
const {likelySearchOrigin,eligibleSearchLanding}=require("../apps/web/lib/search-origin.cjs");
const {validate,summarize}=require("../scripts/funnel-core.cjs");
const {funnelAction}=require("../scripts/funnel-server.cjs");
for(const ref of ["https://www.google.com/search?q=private","https://www.google.de/","https://www.bing.com/","https://duckduckgo.com/"])assert.equal(likelySearchOrigin(ref,"/guides/shithead-card-game-rules",""),true);
for(const ref of ["","https://google.com.evil.example/","https://evil.example/?next=google.com","https://www.google.com:444/","http://google.com/","https://x@www.google.com/","https://pileheads.com/"])assert.equal(likelySearchOrigin(ref,"/play",""),false);
for(const query of ["?utm_source=unknown","?utm_medium=cpc","?gclid=secret","?GBRAID=x","?room=ABC12345","?qr_campaign=x","?token=secret"])assert.equal(eligibleSearchLanding("/play",query),false);
assert.equal(eligibleSearchLanding("/profile",""),false);
const start={action:"funnel_start",id:crypto.randomUUID(),token:crypto.randomBytes(32).toString("hex"),entry:"play",attribution:{source:null,medium:null,campaign:null},noticeVersion:"v2",organicSearch:true};
assert.equal(validate(start),start);
for(const patch of [{organicSearch:false},{organicSearch:"https://google.com/"},{entry:"invite"},{attribution:{source:"creator",medium:"creator",campaign:"launch"}},{qrCampaignId:"private"}])assert.throws(()=>validate({...start,...patch}));
assert.equal(summarize([{organic_search:true,play_opened:true,first_started:true,first_completed:true},{organic_search:false}],true).searchOrigin.completed,1);
assert.equal(summarize([],false).searchOrigin,undefined);
let queries=[];
async function db(sql,p){queries.push(sql);if(sql.startsWith("SELECT id"))return [];if(sql.includes("quota"))return [{hits:1}];if(sql.startsWith("INSERT INTO pileheads_funnel_sessions")){assert.match(sql,/organic_search/);assert.equal(p.length,7);assert.equal(p[3],null);return [{id:p[0]}];}throw Error("unexpected query");}
(async()=>{assert.equal((await funnelAction(db,{funnel:true,noticeVersion:"v2"},start)).status,503);assert.equal(queries.length,0);assert.equal((await funnelAction(db,{funnel:true,organicSearch:true,noticeVersion:"v2"},start)).status,201);assert.equal(queries.length,3);console.log("PASS coarse search origin, paid/invite exclusion, opt-in feature gate and grouped completion");})().catch(e=>{console.error(e);process.exitCode=1;});
