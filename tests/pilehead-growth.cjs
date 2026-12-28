"use strict";
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {createHandler}=require("../api/growth.js");
const {validateSubmission,emailAddress,summarizeRows,attributionFromSearch}=require("../scripts/growth-core.cjs");
const {playHref,linkAttributionFromSearch}=require("../apps/web/lib/growth-attribution.cjs");
const {createLog,observe,exportReport}=require("../apps/web/lib/playtest-insights-core.cjs");

const reportLog=createLog();
for(const phase of ["setup","play","over"])observe(reportLog,{key:"PRIVATE_ROOM",mode:"online",phase});
const report=exportReport(reportLog,{fun:5,clarity:4,wouldReplay:"yes"});
assert.equal(playHref("/play",linkAttributionFromSearch("?utm_source=reddit&utm_medium=community")),"/play?utm_source=reddit&utm_medium=community");
assert.equal(linkAttributionFromSearch("?utm_source=facebook").source,"facebook");
assert.equal(attributionFromSearch("?utm_source=reddit").source,null,"session schema remains compatible");
const attribution=attributionFromSearch("?utm_source=instagram&utm_medium=organic_social&utm_campaign=launch&room=PRIVATE_ROOM&utm_content=private");
assert.deepEqual(attribution,{source:"instagram",medium:"organic_social",campaign:"launch"});
assert.deepEqual(attributionFromSearch("?utm_source=private-email&foo=abc"),{source:null,medium:null,campaign:null});
assert.equal(playHref("/play",attribution),"/play?utm_source=instagram&utm_medium=organic_social&utm_campaign=launch");
assert.equal(playHref("/other",attribution),"/other");
for(const anchor of ["private-table","solo-table","online-table","practice-drills"]){
  assert.equal(playHref("/play#"+anchor,attribution),"/play?utm_source=instagram&utm_medium=organic_social&utm_campaign=launch#"+anchor);
}
for(const href of ["/play?room=PRIVATE_ROOM","/play#unexpected","https://evil.example/play","/play?email=private@example.com"]){assert.equal(playHref(href,attribution),href);}
assert.equal(playHref("/play#private-table",{source:null,medium:null,campaign:null}),"/play#private-table");
const data={action:"report",id:crypto.randomUUID(),report,attribution,noticeVersion:"v1"};
assert.equal(validateSubmission(data).id,data.id);
assert.throws(()=>validateSubmission({...data,attribution:{...attribution,source:"some-private-id"}}));
assert.throws(()=>validateSubmission({...data,room:"PRIVATE_ROOM"}));
assert.equal(emailAddress("  Test+Deck@Example.com "),"test+deck@example.com");
for(const invalid of ["x","a..b@example.com","a@-example.com","a@example.com\nBcc:x@y.com",null])assert.equal(emailAddress(invalid),null);
assert.equal(summarizeRows([{report,attribution}]).sources.instagram.rounds.online.completed,1);

const env={PILEHEAD_GROWTH_DATABASE_URL:"mock",PILEHEAD_GROWTH_ENABLED:"1",VERCEL_ENV:"production",
  PILEHEAD_GROWTH_PRIVACY_URL:"https://pileheads.com/privacy",PILEHEAD_GROWTH_NOTICE_VERSION:"v1",
  PILEHEAD_GROWTH_OPERATOR_TOKEN:"x".repeat(40),RESEND_API_KEY:"fake",PILEHEAD_WAITLIST_FROM:"test@example.com"};
const reports=new Map(),emails=new Map(),sent=[],calls=[],sourceCounts=[];
let cap=false;
const hash=x=>crypto.createHash("sha256").update(x).digest("hex");
async function db(sql,params){
  calls.push(sql);
  if(sql.startsWith("INSERT INTO pileheads_growth_quota"))return cap?[]:[{hits:1}];
  if(sql.startsWith("INSERT INTO pileheads_growth_reports")){
    if(!reports.has(params[0]))reports.set(params[0],{report:JSON.parse(params[1]),attribution:JSON.parse(params[2]),noticeVersion:params[3]});
    return [];
  }
  if(sql.startsWith("SELECT report,attribution"))return [...reports.values()];
  if(sql.startsWith("SELECT count(*)"))return [{confirmed:[...emails.values()].filter(e=>e.confirmed).length,pending:[...emails.values()].filter(e=>!e.confirmed).length}];
  if(sql.startsWith("INSERT INTO pileheads_waitlist_source_daily")){sourceCounts.push(params);return [];}
  if(sql.startsWith("INSERT INTO pileheads_waitlist")){
    if(emails.has(params[0]))return [];
    emails.set(params[0],{confirm:params[1],unsubscribe:params[2],version:params[3],confirmed:false});
    return [{email:params[0]}];
  }
  if(sql.startsWith("UPDATE pileheads_waitlist")){
    const row=[...emails.values()].find(e=>e.confirm===params[0]&&!e.confirmed);
    if(!row)return [];
    row.confirmed=true;row.confirm=null;return [{confirmed_at:"now"}];
  }
  if(sql.startsWith("DELETE FROM pileheads_waitlist")){
    for(const [email,row] of emails)if(row.unsubscribe===params[0]||row.confirm===params[0]&&!row.confirmed)emails.delete(email);
    return [];
  }
  throw Error("Unexpected query");
}
const mail=async (_env,email,confirm,unsubscribe)=>sent.push({email,confirm,unsubscribe});
async function req(handler,{method="POST",body=data,query={},headers={}}={}){
  let status,value;const responseHeaders={};
  const res={setHeader(k,v){responseHeaders[k]=v;},status(n){status=n;return this;},json(v){value=v;return this;}};
  await handler({method,body,query,headers:{origin:"https://pileheads.com","content-type":"application/json",...headers}},res);
  assert.equal(responseHeaders["Cache-Control"],"no-store");
  return {status,value};
}
async function main(){
  const disabled=createHandler({env:{},db,mail});
  assert.deepEqual((await req(disabled,{method:"GET",query:{status:"1"}})).value,{ok:true,reports:false,waitlist:false,postRoundCapture:false,funnel:false,privacyUrl:null,noticeVersion:null});
  assert.equal((await req(disabled)).status,503);
  assert.equal(calls.length,0);
  assert.equal((await req(disabled,{method:"GET",query:{analytics_policy:"1"}})).value.ga4,"opt-in");
  assert.equal((await req(disabled,{body:{action:"aggregate_event",metric:"home_view"}})).status,503);
  assert.equal(calls.length,0);
  const noNotice=createHandler({env:{...env,PILEHEAD_GROWTH_PRIVACY_URL:"https://evil.example/privacy"},db,mail});
  assert.equal((await req(noNotice)).status,503);
  assert.equal(calls.length,0);
  const handler=createHandler({env,db,mail,admin:async req=>req.headers.authorization==="Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN});
  assert.equal((await req(handler,{method:"GET",query:{status:"1"}})).value.noticeVersion,"v1");
  assert.equal((await req(handler,{headers:{origin:"https://evil.example"}})).status,403);
  assert.equal((await req(handler,{body:{...data,noticeVersion:"old"}})).status,400);
  assert.equal((await req(handler,{body:{...data,extra:"x".repeat(5000)}})).status,413);
  assert.equal((await req(handler,{method:"GET",query:{summary:"1"}})).status,401);
  assert.equal(calls.length,0);
  assert.equal((await req(handler)).status,202);
  assert.equal((await req(handler)).status,202);
  assert.equal(reports.size,1);
  assert.equal(reports.get(data.id).noticeVersion,"v1");
  cap=true;assert.equal((await req(handler,{body:{...data,id:crypto.randomUUID()}})).status,429);cap=false;
  const signup={action:"waitlist_request",email:"Test@Example.com",consent:true,noticeVersion:"v1"};
  assert.equal((await req(handler,{body:{...signup,consent:false}})).status,400);
  assert.equal((await req(handler,{body:signup})).status,202);
  assert.equal((await req(handler,{body:signup})).status,202);
  assert.equal(sent.length,1);
  const row=emails.get("test@example.com");
  assert.equal(row.confirm,hash(sent[0].confirm));
  assert.equal(row.unsubscribe,hash(sent[0].unsubscribe));
  assert.equal(row.version,"v1");
  assert.equal((await req(handler,{body:{action:"waitlist_confirm",token:"f".repeat(64)}})).status,400);
  assert.equal((await req(handler,{body:{action:"waitlist_confirm",token:sent[0].confirm}})).status,200);
  assert.equal(row.confirmed,true);
  const summary=await req(handler,{method:"GET",query:{summary:"1"},headers:{authorization:"Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN}});
  assert.equal(summary.status,200);assert.equal(summary.value.waitlist.confirmed,1);
  assert.equal(summary.value.all.rounds.online.completed,1);
  assert.ok(!JSON.stringify(summary.value).includes("test@example.com"));
  // Quick Play totals: absent before the migration, then people and AI apart.
  assert.equal("tables" in summary.value,false);
  const withTables=createHandler({env,admin:async()=>true,mail,db:async(sql,params)=>sql.includes("pileheads_table_daily")?[{metric:"seat_rounds_ai",hits:"4"},{metric:"seat_rounds_human",hits:"2"},{metric:"rounds_solo",hits:"2"}]:db(sql,params)});
  const totals=(await req(withTables,{method:"GET",query:{summary:"1"}})).value.tables;
  assert.equal(totals.seat_rounds_human,2);assert.equal(totals.seat_rounds_ai,4);assert.equal(totals.rounds_solo,2);assert.equal(totals.rounds_human,0);
  const beforeAdmin=calls.length;
  const liveDenied=createHandler({env:{...env,VERCEL_ENV:"production"},db,mail,admin:async()=>false});
  assert.equal((await req(liveDenied,{method:"GET",query:{summary:"1"},headers:{authorization:"Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN}})).status,401);
  assert.equal(calls.length,beforeAdmin,"denied admin must not query growth data");
  const liveStaff=createHandler({env:{...env,VERCEL_ENV:"production",PILEHEAD_GROWTH_OPERATOR_TOKEN:undefined},db,mail,admin:async()=>true});
  assert.equal((await req(liveStaff,{method:"GET",query:{summary:"1"}})).status,200);
  // Round-end requires both verified aggregate schema migrations.
  const postRound={action:"waitlist_request",email:"round@example.com",consent:true,noticeVersion:"v1",source:"post_round_first",channel:"reddit"};
  assert.equal((await req(handler,{method:"GET",query:{status:"1"}})).value.postRoundCapture,false);
  assert.equal((await req(handler,{body:postRound})).status,503);
  assert.equal(emails.has("round@example.com"),false);
  const captureOn=createHandler({env:{...env,PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY:"1",PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY:"1"},db,mail});
  assert.equal((await req(captureOn,{method:"GET",query:{status:"1"}})).value.postRoundCapture,true);
  assert.equal((await req(captureOn,{body:postRound})).status,202);
  assert.deepEqual(sourceCounts.at(-1),["post_round_first","reddit"]);
  assert.equal((await req(captureOn,{body:{...postRound,email:"x@example.com",channel:"https://reddit.com/r/x"}})).status,400);
  const stopped=createHandler({env:{...env,PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY:"1",PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY:"1",PILEHEAD_CAPTURE_DISABLED:"1"},db,mail});
  const stoppedStatus=(await req(stopped,{method:"GET",query:{status:"1"}})).value;
  assert.equal(stoppedStatus.waitlist,false);assert.equal(stoppedStatus.postRoundCapture,false);
  assert.equal((await req(stopped,{body:postRound})).status,503);
  const preview=createHandler({env:{...env,VERCEL_ENV:"preview",PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY:"1",PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY:"1"},db,mail});
  assert.equal((await req(preview,{method:"GET",query:{status:"1"}})).value.waitlist,false);
  assert.equal((await req(preview,{body:postRound})).status,503);
  const noSender=createHandler({env:{...env,RESEND_API_KEY:undefined},db,mail});
  assert.equal((await req(noSender,{method:"GET",query:{status:"1"}})).value.waitlist,false);
  assert.equal((await req(stopped,{body:{action:"waitlist_unsubscribe",token:sent[0].unsubscribe}})).status,200);
  assert.equal(emails.has("test@example.com"),false);
  const A=require("../scripts/analytics-policy.cjs");
  let approved=false;let written=0;let ready=true;
  const aggregateDb=async(q,p)=>{
    if(q===A.SETTINGS_SQL)return [{approved,ready}];
    if(q.startsWith("UPDATE public.pileheads_aggregate_settings")){approved=p[0];return [{approved}];}
    if(q===A.DETECT_SQL)return [{ready:true}];
    if(q.startsWith("INSERT INTO pileheads_aggregate_daily")){assert.deepEqual(p,["game_started","reddit"]);written++;return [];}
    return db(q,p);
  };
  const agg=createHandler({env,db:aggregateDb,admin:async r=>r.headers.authorization==="Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN});
  const auth={authorization:"Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN};
  const approval={action:"aggregate_set_approval",approved:true};
  const event={action:"aggregate_event",metric:"game_started",channel:"reddit"};
  assert.equal((await req(agg,{body:approval})).status,401);
  assert.equal((await req(agg,{body:approval,headers:{...auth,origin:"https://evil.example"}})).status,403);
  assert.equal((await req(agg,{body:{...approval,extra:1},headers:auth})).status,400);
  ready=false;assert.equal((await req(agg,{body:approval,headers:auth})).status,503);ready=true;
  assert.equal((await req(agg,{body:event})).status,503);
  assert.equal((await req(agg,{body:approval,headers:auth})).status,200);
  assert.equal((await req(agg,{method:"GET",query:{analytics_policy:"1"}})).value.aggregate,true);
  assert.equal((await req(agg,{body:event,headers:{"sec-gpc":"1"}})).status,503);
  assert.equal((await req(agg,{body:event})).status,202);assert.equal(written,1);
  assert.equal((await req(agg,{body:{...approval,approved:false},headers:auth})).status,200);
  assert.equal((await req(agg,{body:event})).status,503);assert.equal(written,1);
  console.log("Growth API: disabled gate, validation, attribution, idempotency, operator access, waitlist confirmation and removal passed");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
