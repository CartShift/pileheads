"use strict";
// Waitlist / physical / share / social-proof slice: API anti-abuse and
// anti-enumeration behavior plus static guards on the public components.
// Live Neon/Resend acceptance is an activation gate, not covered here; see
// docs/WAITLIST-ACTIVATION.md.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHandler}=require("../api/growth.js");
const {validateWaitlistRequest,WAITLIST_SOURCES}=require("../scripts/growth-core.cjs");

const root=path.join(__dirname,"..");
const read=rel=>fs.readFileSync(path.join(root,rel),"utf8");

// --- Pure payload validation -------------------------------------------------
assert.deepEqual(WAITLIST_SOURCES,["home","shop","deck","post_round_first","unknown"]);
const base={action:"waitlist_request",email:"Test@Example.com",consent:true,noticeVersion:"v1"};
assert.deepEqual(validateWaitlistRequest(base,"v1"),{email:"test@example.com",source:"unknown",channel:"direct",honeypot:false});
assert.deepEqual(
  validateWaitlistRequest({...base,source:"shop",contactWebsite:""},"v1"),
  {email:"test@example.com",source:"shop",channel:"direct",honeypot:false});
assert.equal(validateWaitlistRequest({...base,source:"home",contactWebsite:"https://spam.example"},"v1").honeypot,true);
for(const bad of [
  {...base,consent:false},
  {...base,noticeVersion:"old"},
  {...base,email:"not-an-email"},
  {...base,source:"instagram"},
  {...base,source:"shop?utm_source=x"},
  {...base,extra:"x"},
  {...base,contactWebsite:42},
  {...base,contactWebsite:"x".repeat(201)},
  null,"waitlist_request",[],
])assert.equal(validateWaitlistRequest(bad,"v1"),null,JSON.stringify(bad));

// --- API behavior with mocked persistence and mail ---------------------------
const env={PILEHEAD_GROWTH_DATABASE_URL:"mock",VERCEL_ENV:"production",
  PILEHEAD_GROWTH_PRIVACY_URL:"https://pileheads.com/privacy",PILEHEAD_GROWTH_NOTICE_VERSION:"v1",
  PILEHEAD_GROWTH_OPERATOR_TOKEN:"x".repeat(40),RESEND_API_KEY:"fake",PILEHEAD_WAITLIST_FROM:"test@example.com"};

function harness(handlerEnv){
  const emails=new Map(),sent=[],calls=[];
  let cap=false,rejectItch=false;
  async function db(sql,params){
    calls.push({sql,params});
    if(sql.startsWith("INSERT INTO pileheads_growth_quota"))return cap?[]:[{hits:1}];
    if(sql.startsWith("INSERT INTO pileheads_waitlist_source_daily")){
      if(rejectItch&&params[1]==="itch")throw Object.assign(Error("check violation"),{code:"23514"});
      return [{source:params[0]}];
    }
    if(sql.startsWith("SELECT source,sum(requests)"))return [{source:"shop",requests:3},{source:"home",requests:1}];
    if(sql.startsWith("SELECT report,attribution"))return [];
    if(sql.startsWith("SELECT count(*)"))return [{confirmed:1,pending:0}];
    if(sql.startsWith("INSERT INTO pileheads_waitlist")){
      if(emails.has(params[0]))return []; // existing address: no row, no mail
      emails.set(params[0],{confirm:params[1],unsubscribe:params[2]});
      return [{email:params[0]}];
    }
    if(sql.startsWith("DELETE FROM pileheads_waitlist"))return [];
    throw Error("Unexpected query: "+sql);
  }
  const mail=async(_env,email,confirm,unsubscribe)=>sent.push({email,confirm,unsubscribe});
  const handler=createHandler({env:handlerEnv,db,mail,admin:async req=>req.headers.authorization==="Bearer "+handlerEnv.PILEHEAD_GROWTH_OPERATOR_TOKEN});
  async function req({method="POST",body,query={},headers={}}={}){
    let status,value;const responseHeaders={};
    const res={setHeader(k,v){responseHeaders[k]=v;},status(n){status=n;return this;},json(v){value=v;return this;}};
    await handler({method,body,query,headers:{origin:"https://pileheads.com","content-type":"application/json",...headers}},res);
    assert.equal(responseHeaders["Cache-Control"],"no-store");
    return {status,value};
  }
  return {req,emails,sent,calls,setCap:v=>{cap=v;},setRejectItch:v=>{rejectItch=v;}};
}

async function main(){
  // Disabled: no collection, no database or mail access.
  const disabled=harness({});
  assert.equal((await disabled.req({body:{...base,source:"shop",contactWebsite:""}})).status,503);
  assert.equal(disabled.calls.length,0);
  assert.equal(disabled.sent.length,0);

  const h=harness(env);
  // Validation failures never reach the database.
  for(const bad of [{...base,consent:false},{...base,noticeVersion:"old"},
                    {...base,source:"evil"},{...base,extra:1},{...base,email:"nope"}]){
    assert.equal((await h.req({body:bad})).status,400,JSON.stringify(bad));
  }
  assert.equal(h.calls.length,0);

  // Honeypot: identical generic success, but nothing stored, mailed or
  // counted against the shared daily quota.
  const honeypot=await h.req({body:{...base,email:"bot@example.com",source:"shop",contactWebsite:"https://spam.example"}});
  assert.deepEqual(honeypot,{status:202,value:{ok:true}});
  assert.equal(h.calls.length,0,"honeypot must not touch the database or quota");
  assert.equal(h.sent.length,0);
  assert.equal(h.emails.size,0);

  // New signup from /shop without the source schema: accepted, mailed once,
  // and the source is discarded rather than written anywhere.
  const signup={...base,source:"shop",contactWebsite:""};
  const first=await h.req({body:signup});
  assert.deepEqual(first,{status:202,value:{ok:true}});
  assert.equal(h.sent.length,1);
  assert.ok(!h.calls.some(c=>c.sql.includes("pileheads_waitlist_source_daily")),
    "source must not be stored before the v6 migration flag is set");
  assert.ok(!JSON.stringify(h.calls).includes('"shop"'),"source value must not reach the database pre-migration");

  // Already-registered / pending address: byte-identical response and no
  // second confirmation email, so the endpoint cannot enumerate addresses.
  const again=await h.req({body:signup});
  assert.deepEqual(again,first);
  assert.equal(h.sent.length,1);

  // Legacy four-field payload from an older cached page still works.
  assert.equal((await h.req({body:{...base,email:"legacy@example.com"}})).status,202);
  assert.equal(h.sent.length,2);

  // Daily quota still caps accepted requests.
  h.setCap(true);
  assert.equal((await h.req({body:{...base,email:"capped@example.com",source:"deck",contactWebsite:""}})).status,429);
  h.setCap(false);

  // With the v6 schema flag on, the source is counted in aggregate only:
  // the counting query carries the page category and never the email.
  const counted=harness({...env,PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY:"1"});
  assert.equal((await counted.req({body:{...base,email:"counted@example.com",source:"deck",contactWebsite:""}})).status,202);
  const sourceCalls=counted.calls.filter(c=>c.sql.includes("pileheads_waitlist_source_daily"));
  assert.equal(sourceCalls.length,1);
  assert.deepEqual(sourceCalls[0].params,["deck"]);
  assert.ok(!JSON.stringify(sourceCalls).includes("counted@example.com"));
  // Honeypot hits are not counted as page demand either.
  await counted.req({body:{...base,email:"bot2@example.com",source:"deck",contactWebsite:"spam"}});
  assert.equal(counted.calls.filter(c=>c.sql.includes("pileheads_waitlist_source_daily")).length,1);
  // Operator summary exposes only the aggregate source counts.
  const summary=await counted.req({method:"GET",query:{summary:"1"},
    headers:{authorization:"Bearer "+env.PILEHEAD_GROWTH_OPERATOR_TOKEN}});
  assert.equal(summary.status,200);
  assert.deepEqual(summary.value.waitlist.sourcesLast30Days,{shop:3,home:1});
  assert.ok(!JSON.stringify(summary.value).includes("counted@example.com"));

  // itch channel: counted distinctly once the v12 constraint allows it;
  // before that, the rejected insert is retried once as 'other' and the
  // signup itself is never blocked or double-counted.
  const itchCounted=harness({...env,PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY:"1",PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY:"1"});
  assert.equal((await itchCounted.req({body:{...base,email:"itch@example.com",source:"post_round_first",channel:"itch",contactWebsite:""}})).status,202);
  let itchCalls=itchCounted.calls.filter(c=>c.sql.includes("pileheads_waitlist_source_daily"));
  assert.equal(itchCalls.length,1);
  assert.deepEqual(itchCalls[0].params,["post_round_first","itch"]);
  itchCounted.setRejectItch(true);
  assert.equal((await itchCounted.req({body:{...base,email:"itch2@example.com",source:"post_round_first",channel:"itch",contactWebsite:""}})).status,202);
  itchCalls=itchCounted.calls.filter(c=>c.sql.includes("pileheads_waitlist_source_daily"));
  assert.deepEqual(itchCalls.map(c=>c.params),[["post_round_first","itch"],["post_round_first","itch"],["post_round_first","other"]]);

  // --- Static component guards ----------------------------------------------
  const waitlist=read("apps/web/components/deck-waitlist.tsx");
  for(const needle of [
    'source="unknown"','"home"|"shop"|"deck"|"post_round_first"',
    "Deck updates are not open yet.",
    "no email",
    "address is collected on this page right now",
    "Checking whether deck updates are open",
    "Could not check deck update availability.",
    "already on the list and no new confirmation is",
    "Your subscription is not active until confirmed",
    'name="contactWebsite"','autoComplete="off"','tabIndex={-1}',
    "aria-live=\"polite\"",'role="alert"',"aria-invalid","aria-describedby",
    "confirmationHeading.current?.focus","emailInput.current?.focus","consentInput.current?.focus",
    "notice version","contactWebsite:honeypot","source,",
  ])assert.ok(waitlist.includes(needle),"deck-waitlist missing: "+needle);
  // Page placements keep the honest disabled state; only the post-round
  // placement renders nothing when capture is unavailable (spec).
  assert.ok(waitlist.includes('postRound&&(phase==="loading"||phase==="status-error"||phase==="disabled"))return null'));

  const shop=read("apps/web/app/shop/page.tsx");
  for(const needle of ["2–5","8+","10–20 minutes","Playtesting","NOT YET FOR SALE",
                       'source="shop"',"DeckShare","SocialProof","not a preorder",
                       "have not been announced"])
    assert.ok(shop.includes(needle),"shop missing: "+needle);
  for(const invented of ["€","$","£","in stock","Add to cart","ships in","box contains"])
    assert.ok(!shop.includes(invented),"shop must not invent: "+invented);

  const share=read("apps/web/components/deck-share.tsx");
  for(const needle of ["navigator.share","navigator.clipboard","execCommand",
                       "AbortError",'aria-live="polite"',"readOnly",
                       "window.location.origin+window.location.pathname"])
    assert.ok(share.includes(needle),"deck-share missing: "+needle);
  assert.ok(!share.includes("utm_"),"share links must not add tracking parameters");

  const proof=read("apps/web/components/social-proof.tsx");
  assert.ok(proof.includes("VERIFIED_SOCIAL_PROOF:readonly VerifiedProofEntry[]=[]"),
    "no verified quotes exist yet; the list must stay empty until one is verified");
  for(const needle of ["No player reviews have been published yet","entries.filter(isVerified)",
                       "verifiedAt","Print playtest cards"])
    assert.ok(proof.includes(needle),"social-proof missing: "+needle);

  const sql=read("db/growth-v6-waitlist-source.sql");
  assert.ok(sql.includes("pileheads_waitlist_source_daily"));
  assert.ok(!/email/i.test(sql.replace(/--.*$/gm,"")),"source table must not store emails");

  console.log("Waitlist/share/social-proof: validation, honeypot, anti-enumeration, quota, aggregate source counting and component guards passed");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
