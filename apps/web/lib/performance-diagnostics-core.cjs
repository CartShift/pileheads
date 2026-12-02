"use strict";
// Voluntary local aggregate. Never export resource URLs, identifiers or raw entries.
const finite=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const rounded=v=>finite(v)?Math.round(v):null;
const sum=values=>values.reduce((a,b)=>a+(finite(b)?b:0),0);
function summarize({navigation,resources=[],observed={}}){
 const nav=navigation||null;
 const lcp=Array.isArray(observed.lcp)?observed.lcp.map(e=>e.startTime).filter(finite):[];
 const shifts=Array.isArray(observed.shifts)?observed.shifts.filter(e=>e.hadRecentInput===false&&finite(e.value)):null;
 const tasks=Array.isArray(observed.tasks)?observed.tasks.map(e=>e.duration).filter(finite):null;
 const interactions=new Map();
 if(Array.isArray(observed.events))for(const e of observed.events){
  if(!Number.isSafeInteger(e.interactionId)||e.interactionId<=0||!finite(e.duration))continue;
  interactions.set(e.interactionId,Math.max(interactions.get(e.interactionId)||0,e.duration));
 }
 const times=[...interactions.values()].sort((a,b)=>a-b);
 const categories=["script","css","link","img","fetch","other"];
 const byKind=Object.fromEntries(categories.map(kind=>[kind,{count:0,encodedBytes:0,transferBytes:0}]));
 for(const r of resources){
  const kind=categories.includes(r.initiatorType)?r.initiatorType:"other";
  const x=byKind[kind];x.count++;x.encodedBytes+=rounded(r.encodedBodySize)||0;x.transferBytes+=rounded(r.transferSize)||0;
 }
 return {schema:"pileheads-device-performance-v1",scope:"document-lifetime-observed-entries",
  navigation:nav?{ttfbMs:rounded(nav.responseStart),domContentLoadedMs:rounded(nav.domContentLoadedEventEnd),loadMs:nav.loadEventEnd>0?rounded(nav.loadEventEnd):null}:null,
  lcpMs:lcp.length?rounded(Math.max(...lcp)):null,
  observedShiftSum:shifts===null?null:Math.round(sum(shifts.map(e=>e.value))*10000)/10000,
  longTasks:tasks===null?null:{count:tasks.length,totalMs:rounded(sum(tasks)),maxMs:tasks.length?rounded(Math.max(...tasks)):null},
  sampledInteractions:!Array.isArray(observed.events)?null:{count:times.length,p95DurationMs:times.length?rounded(times[Math.ceil(times.length*.95)-1]):null,maxDurationMs:times.length?rounded(times.at(-1)):null},
  resources:byKind};
}
module.exports={summarize};
