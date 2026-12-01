"use strict";
const {attributionFromSearch}=require("./growth-attribution.cjs");
const {byPath}=require("./qr-links.cjs");
const PAGES=Object.freeze({"/":"Home","/deck":"Deck","/how-to-play":"How to play","/strategy":"Strategy","/guides/shithead-vs-pileheads":"Shithead comparison","/guides/shithead-card-game-rules":"Shithead rules","/play-with-friends":"Play with friends","/try":"Packaging QR","/join":"Community card","/qr/retail":"Retail QR","/qr/creator":"Creator QR"});
function pageFor(pathname,search=""){
  const path=pathname.replace(/\/+$/,"")||"/";
  if(!Object.prototype.hasOwnProperty.call(PAGES,path))return null;
  // Deck-update email CTA uses a fixed campaign tuple, never a recipient ID.
  // The existing first-party session funnel retains its own original taxonomy.
  const input=new URLSearchParams(search);
  const deckEmail=path==="/deck"&&input.getAll("utm_source").length===1&&input.getAll("utm_medium").length===1&&input.getAll("utm_campaign").length===1&&input.get("utm_source")==="deck_updates"&&input.get("utm_medium")==="email"&&input.get("utm_campaign")==="deck_update";
  const qr=byPath(path);
  const a=qr?{source:qr.source,medium:"qr",campaign:"physical_launch"}:deckEmail?{source:"deck_updates",medium:"email",campaign:"deck_update"}:attributionFromSearch(search),params=new URLSearchParams();
  if(a.source)params.set("utm_source",a.source);
  if(a.medium)params.set("utm_medium",a.medium);
  if(a.campaign)params.set("utm_campaign",a.campaign);
  return {page_title:PAGES[path],page_location:"https://pileheads.com"+path+(params.size?"?"+params.toString():"")};
}
function safeReferrer(value){
  try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)?u.origin+"/":"";}catch{return "";}
}
function isProductionHost(host){return host==="pileheads.com"||host==="www.pileheads.com";}
function isMeasurementId(id){return /^G-[A-Z0-9]+$/.test(id||"");}
function isPrivacyUrl(value){
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}
}
// The production stream ID and canonical privacy URL are public constants.
function analyticsConfig(override,switchValue){
  const id=override||"G-YK7G5BV6TK";
  const privacy="https://pileheads.com/privacy";
  // A malformed explicit override fails closed; only 0 is the emergency off switch.
  return {id,privacy,enabled:switchValue!=="0"&&isMeasurementId(id)&&isPrivacyUrl(privacy)};
}
module.exports={pageFor,safeReferrer,isProductionHost,isMeasurementId,isPrivacyUrl,analyticsConfig};
