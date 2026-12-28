"use strict";
const assert=require("node:assert/strict");
const {channelFrom,buildGa4Event,durationBucket,captureEligible,CHANNELS,visitChannel,internalDevice}=require("../apps/web/lib/capture-core.cjs");
const {validateWaitlistRequest,WAITLIST_SOURCES,WAITLIST_CHANNELS}=require("../scripts/growth-core.cjs");

// Closed aggregate channel: UTM wins, referrer domain maps, room invite
// is a referral, and no URL/query/free-form value ever survives.
assert.equal(channelFrom("?utm_source=instagram&utm_medium=social&utm_campaign=launch",""),"instagram");
assert.equal(channelFrom("?utm_source=Reddit","https://www.google.com/"),"reddit");
assert.equal(channelFrom("?utm_source=someone@example.com",""),"other");
assert.equal(channelFrom("","https://www.facebook.com/groups/123"),"facebook");
assert.equal(channelFrom("","https://youtu.be/abc"),"youtube");
assert.equal(channelFrom("","https://pileheads.com/shop"),"direct");
assert.equal(channelFrom("","https://example.com/page?email=a@b.com"),"other");
assert.equal(channelFrom("?room=ABCD1234&utm_source=instagram",""),"referral_room");
// itch.io: exact UTM values and itch referrer hosts only; lookalikes and
// free-form values stay 'other', and no raw value ever survives.
assert.equal(channelFrom("?utm_source=itch.io&utm_medium=embed",""),"itch");
assert.equal(channelFrom("?utm_source=itch&utm_medium=listing",""),"itch");
assert.equal(channelFrom("?utm_source=ITCH.IO","https://www.google.com/"),"itch");
assert.equal(channelFrom("?utm_source=itchio",""),"other");
assert.equal(channelFrom("?utm_source=itch.io.evil.example",""),"other");
assert.equal(channelFrom("","https://pileheads.itch.io/pileheads"),"itch");
assert.equal(channelFrom("","https://itch.io/games"),"itch");
assert.equal(channelFrom("","https://html-classic.itch.zone/html/123/index.html"),"itch");
assert.equal(channelFrom("","https://notitch.io/page"),"other");
assert.equal(channelFrom("","https://itch.io.evil.example/page"),"other");
// Explicit invite / room precedence is unchanged for itch arrivals.
assert.equal(channelFrom("?room=ABCD1234&utm_source=itch.io",""),"referral_room");
assert.equal(channelFrom("?room=not-a-room-code-123",""),"direct");
assert.equal(channelFrom("",""),"direct");
assert.equal(channelFrom("","not a url"),"direct");

const store=new Map();
const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
assert.equal(visitChannel(storage,"?utm_source=reddit",""),"reddit");
assert.equal(visitChannel(storage,"?utm_source=facebook",""),"facebook","new campaign supersedes stale arrival");
assert.equal(visitChannel(storage,"?utm_source=reddit",""),"reddit");
assert.equal(visitChannel(storage,"?room=ABCD1234",""),"reddit","host retains campaign after URL rewrite");
assert.equal(visitChannel(storage,"?room=ABCD1234","",true),"referral_room");
assert.equal(visitChannel(storage,"",""),"referral_room");
// itch arrival is fixed for the visit: a host's rewritten room URL keeps
// it, an explicit invite still wins, and a new campaign supersedes it.
const itchStore=new Map();
const itchStorage={getItem:k=>itchStore.get(k),setItem:(k,v)=>itchStore.set(k,v)};
assert.equal(visitChannel(itchStorage,"?utm_source=itch.io&utm_medium=embed","https://pileheads.itch.io/pileheads"),"itch");
assert.equal(visitChannel(itchStorage,"?room=ABCD1234",""),"itch","host retains itch after URL rewrite");
assert.equal(visitChannel(itchStorage,"?room=ABCD1234","",true),"referral_room","explicit invite wins over itch");
assert.equal(visitChannel(itchStorage,"?utm_source=itch.io",""),"itch");
assert.equal(visitChannel(itchStorage,"?utm_source=reddit",""),"reddit","new campaign supersedes itch");
assert.equal(captureEligible({submittedAt:Date.now()-31*86400000}),true);
// GA4 events: exact spec names, closed params only, PII rejected.
assert.deepEqual(buildGa4Event("funnel_landing",{source_channel:"reddit",landing_page:"home"}),
  {name:"funnel_landing",params:{source_channel:"reddit",landing_page:"home"}});
assert.equal(buildGa4Event("funnel_landing",{source_channel:"reddit",landing_page:"play"}),null);
assert.equal(buildGa4Event("funnel_landing",{source_channel:"https://instagram.com/x"}),null);
assert.deepEqual(buildGa4Event("funnel_landing",{source_channel:"itch",landing_page:"home"}),
  {name:"funnel_landing",params:{source_channel:"itch",landing_page:"home"}});
for(const name of ["game_start","first_move","round_complete","capture_prompt_shown","capture_submit","capture_confirmed","capture_dismiss","invite_sent","invite_landing","rematch_start"])
  assert.equal(buildGa4Event(name,{}),null,"retired GA4 gameplay event: "+name);
assert.equal(durationBucket(60000),"under_2m");
assert.equal(durationBucket(240000),"2_5m");
assert.equal(durationBucket(-1),"unknown");

// Frequency: once per visit, never after skip/submit/registration,
// at most once per 7 days on a device.
const now=Date.now();
assert.equal(captureEligible({},now),true);
assert.equal(captureEligible({dismissedThisVisit:true},now),false);
assert.equal(captureEligible({submittedThisVisit:true},now),false);
assert.equal(captureEligible({submittedAt:now},now),false);
assert.equal(captureEligible({lastShownAt:now-86400000},now),false);
assert.equal(captureEligible({lastShownAt:now-8*86400000},now),true);

// Server validation reuses the waitlist mechanism with the new source
// and closed channel; anything else is rejected.
assert.ok(WAITLIST_SOURCES.includes("post_round_first"));
assert.deepEqual([...WAITLIST_CHANNELS],[...CHANNELS]);
const base={action:"waitlist_request",email:"Test@Example.com",consent:true,noticeVersion:"v1",source:"post_round_first",channel:"instagram"};
assert.deepEqual(validateWaitlistRequest(base,"v1"),{email:"test@example.com",source:"post_round_first",channel:"instagram",honeypot:false});
assert.equal(validateWaitlistRequest({...base,channel:"itch"},"v1").channel,"itch");
assert.equal(validateWaitlistRequest({...base,channel:"itch.io"},"v1"),null,"raw UTM value is not a channel");
assert.equal(validateWaitlistRequest({...base,channel:"https://instagram.com/x"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,channel:"a@b.com"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,source:"post_round_second"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,room:"ABCD1234"},"v1"),null);
assert.equal(validateWaitlistRequest({action:"waitlist_request",email:"a@b.com",consent:true,noticeVersion:"v1"},"v1").channel,"direct");
// Internal device mark: ?internal=1 persists locally, ?internal=0 clears,
// unrelated params never mark, and no identity is stored.
const internalStore=new Map();
const internalStorage={getItem:k=>internalStore.get(k)??null,setItem:(k,v)=>internalStore.set(k,v),removeItem:k=>internalStore.delete(k)};
assert.equal(internalDevice(internalStorage,""),false);
assert.equal(internalDevice(internalStorage,"?utm_source=reddit"),false);
assert.equal(internalDevice(internalStorage,"?internal=1"),true);
assert.equal(internalDevice(internalStorage,""),true,"mark persists after the param is gone");
assert.equal(internalDevice(internalStorage,"?room=ABCD1234"),true);
assert.equal(internalDevice(internalStorage,"?internal=0"),false);
assert.equal(internalDevice(internalStorage,""),false,"cleared mark stays cleared");
assert.equal(internalDevice(internalStorage,"?internal=yes"),false,"only exact 1 marks");
console.log("Post-round capture: closed channel, GA4 params, frequency and waitlist validation passed");
