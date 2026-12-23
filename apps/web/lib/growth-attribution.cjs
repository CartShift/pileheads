"use strict";
const {QR}=require("./qr-links.cjs");
const QR_SOURCES=Object.freeze(Object.values(QR).map(v=>v.source));
const SOURCES=["instagram","tiktok","youtube","community","creator","player_share"];
const MEDIUMS=["organic_social","community","creator","referral"];
const CAMPAIGNS=["launch","playtest","round_result"];
const MEASUREMENT_SOURCES=Object.freeze([...SOURCES,...QR_SOURCES]);
const MEASUREMENT_MEDIUMS=Object.freeze([...MEDIUMS,"qr"]);
const MEASUREMENT_CAMPAIGNS=Object.freeze([...CAMPAIGNS,"physical_launch"]);
function attribution(input) {
  if(QR_SOURCES.includes(input?.source)&&input?.medium==="qr"&&input?.campaign==="physical_launch")return {source:input.source,medium:"qr",campaign:"physical_launch"};
  const clean=(key,allowed)=>allowed.includes(input?.[key])?input[key]:null;
  return {source:clean("source",SOURCES),medium:clean("medium",MEDIUMS),campaign:clean("campaign",CAMPAIGNS)};
}
function attributionFromSearch(search) {
  const p=new URLSearchParams(search);
  return attribution({source:p.get("utm_source"),medium:p.get("utm_medium"),campaign:p.get("utm_campaign")});
}
function linkAttributionFromSearch(search){
  const a=attributionFromSearch(search);
  const channel=new URLSearchParams(search).get("utm_source")?.toLowerCase();
  if(["reddit","facebook"].includes(channel))a.source=channel;
  return a;
}
function playHref(href,source) {
  const a=attribution(source);
  if(["reddit","facebook"].includes(source?.source))a.source=source.source;
  const p=new URLSearchParams();
  if(a.source)p.set("utm_source",a.source);
  if(a.medium)p.set("utm_medium",a.medium);
  if(a.campaign)p.set("utm_campaign",a.campaign);
  // Only public lobby destinations may inherit the fixed campaign categories.
  // Never rewrite room invitations, arbitrary query strings or other origins.
  const allowed=new Set(["/play","/play#private-table","/play#solo-table","/play#online-table","/play#practice-drills","/play#play-bot"]);
  if(!allowed.has(href)||!p.size)return href;
  const hash=href.slice("/play".length);
  return "/play?"+p.toString()+hash;
}
function legacyAttribution(input){
 const a=attribution(input),qr=Object.values(QR).find(v=>v.source===a.source);
 return qr?{source:qr.legacy,medium:qr.legacy==="creator"?"creator":"community",campaign:"launch"}:a;
}
module.exports={SOURCES,MEDIUMS,CAMPAIGNS,MEASUREMENT_SOURCES,MEASUREMENT_MEDIUMS,MEASUREMENT_CAMPAIGNS,QR_SOURCES,attribution,legacyAttribution,attributionFromSearch,linkAttributionFromSearch,playHref};
