"use strict";
// Post-first-round email capture: pure, privacy-closed helpers.
// Only fixed categories ever leave the browser: no email, player name,
// room code, full URL or free-form query value is accepted here.
const CHANNELS=Object.freeze(["instagram","facebook","reddit","tiktok","youtube","itch","direct","referral_room","other"]);
const PLACEMENTS=Object.freeze(["home","shop","deck","post_round_first","unknown"]);
const MODES=Object.freeze(["bot","quick","friends","daily"]);
const RESULTS=Object.freeze(["win","loss","other"]);
const LANDING_PAGES=Object.freeze(["home","play","shop","deck","other"]);
const DURATION_BUCKETS=Object.freeze(["under_2m","2_5m","5_10m","over_10m","unknown"]);
const UTM_CHANNELS={instagram:"instagram",ig:"instagram",facebook:"facebook",fb:"facebook",reddit:"reddit",tiktok:"tiktok",tt:"tiktok",youtube:"youtube",yt:"youtube",itch:"itch","itch.io":"itch"};
const REFERRER_CHANNELS=[["instagram.com","instagram"],["facebook.com","facebook"],["fb.com","facebook"],["reddit.com","reddit"],["tiktok.com","tiktok"],["youtube.com","youtube"],["youtu.be","youtube"],["itch.io","itch"],["itch.zone","itch"]];

function channelFrom(search,referrer){
  const params=new URLSearchParams(typeof search==="string"?search:"");
  // A room invitation is a referral regardless of any campaign markers;
  // the room code itself is never read into the result.
  if(/^[a-zA-Z0-9]{8}$/.test(params.get("room")||""))return "referral_room";
  const utm=(params.get("utm_source")||"").trim().toLowerCase();
  if(utm)return UTM_CHANNELS[utm]||"other";
  if(typeof referrer==="string"&&referrer){
    try{
      const host=new URL(referrer).hostname.toLowerCase();
      if(host==="pileheads.com"||host==="www.pileheads.com")return "direct";
      for(const [domain,channel] of REFERRER_CHANNELS)
        if(host===domain||host.endsWith("."+domain))return channel;
      return "other";
    }catch{return "direct";}
  }
  return "direct";
}

// Store only the closed category, never the incoming referrer or query.
// A true invite is explicitly selected before the room URL is rewritten.
function visitChannel(storage,search,referrer,invite=false){
  const key="pileheads-arrival-channel-v1";
  try{
    const previous=storage.getItem(key);
    // An explicit new campaign arrival supersedes a stale tab category.
    // The host's rewritten room URL alone must never reclassify the host.
    const params=new URLSearchParams(search);
    const explicit=!!params.get("utm_source")?.trim()&&!params.has("room");
    const next=invite?"referral_room":explicit?channelFrom(search,referrer):CHANNELS.includes(previous)?previous:channelFrom(search,referrer);
    storage.setItem(key,next);return next;
  }catch{return invite?"referral_room":channelFrom(search,referrer);}
}
const EVENT_PARAMS={
  funnel_landing:{source_channel:CHANNELS,landing_page:["home","shop","deck"]},
};
// Strict builder: unknown events, unknown keys or values outside the
// closed lists return null, so PII can never ride along in an event.
function buildGa4Event(name,params={}){
  const spec=EVENT_PARAMS[name];
  if(!spec||!params||typeof params!=="object"||Array.isArray(params))return null;
  const clean={};
  for(const [key,value] of Object.entries(params)){
    if(!spec[key]||!spec[key].includes(value))return null;
    clean[key]=value;
  }
  return {name,params:clean};
}
function durationBucket(ms){
  if(!Number.isFinite(ms)||ms<0)return "unknown";
  if(ms<120000)return "under_2m";
  if(ms<300000)return "2_5m";
  if(ms<600000)return "5_10m";
  return "over_10m";
}
const WEEK=7*86400000;
// Show at most once per visit, never after skip/submit in that visit,
// pause for 30 days after a generic submitted response; otherwise at most once per 7 days.
function captureEligible(state,now=Date.now()){
  if(!state||(Number(state.submittedAt)>0&&now-Number(state.submittedAt)<30*86400000)||state.dismissedThisVisit||state.submittedThisVisit)return false;
  const last=Number(state.lastShownAt);
  return !Number.isFinite(last)||last<=0||now-last>=WEEK;
}
// Internal team devices opt out of all measurement so organic counts stay
// clean: visiting any page once with ?internal=1 stores a local flag on
// that browser, ?internal=0 clears it. The flag never leaves the device
// and carries no identity; it only suppresses counting.
const INTERNAL_KEY="pileheads-internal-device-v1";
function internalDevice(storage,search){
  try{
    const mark=new URLSearchParams(typeof search==="string"?search:"").get("internal");
    if(mark==="1"){storage.setItem(INTERNAL_KEY,"1");return true;}
    if(mark==="0"){storage.removeItem(INTERNAL_KEY);return false;}
    return storage.getItem(INTERNAL_KEY)==="1";
  }catch{return false;}
}
module.exports={CHANNELS,PLACEMENTS,MODES,channelFrom,visitChannel,buildGa4Event,durationBucket,captureEligible,internalDevice,INTERNAL_KEY};
