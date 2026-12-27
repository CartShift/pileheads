"use strict";

const {validateReport,aggregateReports}=require("./playtest-report-aggregate.cjs");
const {MEASUREMENT_SOURCES:SOURCES,attribution,attributionFromSearch}=require("../apps/web/lib/growth-attribution.cjs");
const exact=(v,ks)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
function validateSubmission(b) {
  if(!exact(b,["action","id","report","attribution","noticeVersion"])||b.action!=="report"||typeof b.noticeVersion!=="string"||!/^[a-zA-Z0-9._-]{1,40}$/.test(b.noticeVersion)||
     typeof b.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(b.id)||
     !exact(b.attribution,["source","medium","campaign"])) throw Error("invalid_report");
  const clean=attribution(b.attribution);
  if(Object.keys(clean).some(k=>clean[k]!==b.attribution[k])) throw Error("invalid_attribution");
  validateReport(b.report);
  return {id:b.id.toLowerCase(),report:b.report,attribution:clean};
}
function emailAddress(value) {
  if(typeof value!=="string") return null;
  const email=value.trim().toLowerCase();
  if(email.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email))return null;
  const [local,domain]=email.split("@");
  if(local.length>64||local.startsWith(".")||local.endsWith(".")||local.includes("..")||
     domain.split(".").some(p=>p.length>63||p.startsWith("-")||p.endsWith("-")))return null;
  return email;
}
const WAITLIST_SOURCES=["home","shop","deck","post_round_first","unknown"];
const {CHANNELS:WAITLIST_CHANNELS}=require("../apps/web/lib/capture-core.cjs");
// Pure waitlist payload validation. Accepts the legacy four-field payload and
// the current payload with an optional fixed page source plus a honeypot
// field. The source is a page category only: it must never carry an email,
// campaign string, referrer or any other identifier, and it is counted only
// in aggregate (see db/growth-v6-waitlist-source.sql), never joined to an
// address. A filled honeypot is reported separately so the API can answer
// with the same generic success response without storing or mailing anything.
function validateWaitlistRequest(b,noticeVersion) {
  if(!b||typeof b!=="object"||Array.isArray(b))return null;
  const keys=Object.keys(b);
  const allowed=["action","consent","email","noticeVersion","source","channel","contactWebsite"];
  if(keys.some(k=>!allowed.includes(k)))return null;
  if(b.action!=="waitlist_request"||b.consent!==true||b.noticeVersion!==noticeVersion)return null;
  const email=emailAddress(b.email);
  if(!email)return null;
  const source=b.source===undefined?"unknown":b.source;
  if(!WAITLIST_SOURCES.includes(source))return null;
  // Aggregate arrival channel from a closed list only. It is counted with
  // the source in aggregate and never joined to the address; a full URL,
  // referrer or free-form value is rejected outright.
  const channel=b.channel===undefined?"direct":b.channel;
  if(!WAITLIST_CHANNELS.includes(channel))return null;
  if(b.contactWebsite!==undefined&&(typeof b.contactWebsite!=="string"||b.contactWebsite.length>200))return null;
  return {email,source,channel,honeypot:typeof b.contactWebsite==="string"&&b.contactWebsite.trim().length>0};
}
function summarizeRows(rows) {
  const all=aggregateReports(rows.map(r=>r.report));
  const sources={};
  for(const source of [...SOURCES,"unknown"]) {
    const selected=rows.filter(r=>(attribution(r.attribution).source??"unknown")===source);
    if(selected.length) sources[source]=aggregateReports(selected.map(r=>r.report));
  }
  return {all,sources};
}
module.exports={attribution,attributionFromSearch,validateSubmission,emailAddress,summarizeRows,WAITLIST_SOURCES,WAITLIST_CHANNELS,validateWaitlistRequest};
