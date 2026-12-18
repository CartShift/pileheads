"use strict";
const assert=require("node:assert/strict");
const {channelFrom,buildGa4Event,durationBucket,captureEligible,CHANNELS}=require("../apps/web/lib/capture-core.cjs");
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
assert.equal(channelFrom("?room=not-a-room-code-123",""),"direct");
assert.equal(channelFrom("",""),"direct");
assert.equal(channelFrom("","not a url"),"direct");

// GA4 events: exact spec names, closed params only, PII rejected.
assert.deepEqual(buildGa4Event("capture_prompt_shown",{placement:"post_round_first"}),
  {name:"capture_prompt_shown",params:{placement:"post_round_first"}});
assert.deepEqual(buildGa4Event("round_complete",{mode:"bot",duration_bucket:"2_5m",result:"win"}).params.mode,"bot");
assert.equal(buildGa4Event("capture_submit",{placement:"post_round_first",source_channel:"instagram",email:"a@b.com"}),null);
assert.equal(buildGa4Event("invite_sent",{mode:"friends",room:"ABCD1234"}),null);
assert.equal(buildGa4Event("game_start",{mode:"bot",source_channel:"https://instagram.com/x"}),null);
assert.equal(buildGa4Event("unknown_event",{}),null);
for(const name of ["funnel_landing","game_start","first_move","round_complete","capture_prompt_shown","capture_submit","capture_confirmed","capture_dismiss","invite_sent","invite_landing","rematch_start"])
  assert.ok(buildGa4Event(name,{}),name);

assert.equal(durationBucket(60000),"under_2m");
assert.equal(durationBucket(240000),"2_5m");
assert.equal(durationBucket(-1),"unknown");

// Frequency: once per visit, never after skip/submit/registration,
// at most once per 7 days on a device.
const now=Date.now();
assert.equal(captureEligible({},now),true);
assert.equal(captureEligible({dismissedThisVisit:true},now),false);
assert.equal(captureEligible({submittedThisVisit:true},now),false);
assert.equal(captureEligible({registered:true},now),false);
assert.equal(captureEligible({lastShownAt:now-86400000},now),false);
assert.equal(captureEligible({lastShownAt:now-8*86400000},now),true);

// Server validation reuses the waitlist mechanism with the new source
// and closed channel; anything else is rejected.
assert.ok(WAITLIST_SOURCES.includes("post_round_first"));
assert.deepEqual([...WAITLIST_CHANNELS],[...CHANNELS]);
const base={action:"waitlist_request",email:"Test@Example.com",consent:true,noticeVersion:"v1",source:"post_round_first",channel:"instagram"};
assert.deepEqual(validateWaitlistRequest(base,"v1"),{email:"test@example.com",source:"post_round_first",channel:"instagram",honeypot:false});
assert.equal(validateWaitlistRequest({...base,channel:"https://instagram.com/x"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,channel:"a@b.com"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,source:"post_round_second"},"v1"),null);
assert.equal(validateWaitlistRequest({...base,room:"ABCD1234"},"v1"),null);
assert.equal(validateWaitlistRequest({action:"waitlist_request",email:"a@b.com",consent:true,noticeVersion:"v1"},"v1").channel,"direct");
console.log("Post-round capture: closed channel, GA4 params, frequency and waitlist validation passed");
