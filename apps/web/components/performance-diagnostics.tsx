"use client";
import {useState} from "react";
const Core=require("../lib/performance-diagnostics-core.cjs") as {summarize:(input:{navigation:PerformanceEntry|undefined;resources:PerformanceEntry[];observed:Record<string,PerformanceEntry[]|null>})=>object};
async function collect(){
 const observed:Record<string,PerformanceEntry[]|null>={};
 const observers:{observer:PerformanceObserver;entries:PerformanceEntry[]}[]=[];
 const types=[["lcp","largest-contentful-paint"],["shifts","layout-shift"],["tasks","longtask"],["events","event"]] as const;
 for(const [key,type] of types){
  observed[key]=null;
  if(typeof PerformanceObserver==="undefined"||!PerformanceObserver.supportedEntryTypes?.includes(type))continue;
  const entries:PerformanceEntry[]=[];
  let observer:PerformanceObserver|undefined;
  const append=(incoming:PerformanceEntry[])=>{entries.push(...incoming.slice(-512));if(entries.length>512)entries.splice(0,entries.length-512);};
  try{
   observer=new PerformanceObserver(list=>append(list.getEntries()));
   observer.observe({type,buffered:true,...(type==="event"?{durationThreshold:16}:{})} as PerformanceObserverInit);
   observed[key]=entries;observers.push({observer,entries});
  }catch{observer?.disconnect();}
 }
 try{
  // Buffered observers are asynchronous; only run after explicit user action.
  await new Promise(resolve=>window.setTimeout(resolve,150));
  for(const {observer,entries} of observers){entries.push(...observer.takeRecords().slice(-512));if(entries.length>512)entries.splice(0,entries.length-512);}
  return Core.summarize({navigation:performance.getEntriesByType("navigation")[0],resources:performance.getEntriesByType("resource").slice(-512),observed});
 }finally{for(const {observer} of observers)observer.disconnect();}
}
export default function PerformanceDiagnostics(){
 const [snapshot,setSnapshot]=useState<object|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 async function capture(){
  if(busy)return;
  setBusy(true);setError(false);setSnapshot(null);
  try{setSnapshot(await collect());}catch{setError(true);}finally{setBusy(false);}
 }
 function download(){
  if(!snapshot)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="pileheads-performance.json";document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <details className="game-room-performance-diagnostics"><summary>Device performance diagnostics</summary>
  <p className="settings-hint">Optional local snapshot of observed page loading, long tasks and sampled interaction timing. Some browsers omit metrics. Not field Core Web Vitals. No URLs, room codes, card contents, identifiers or automatic uploads. Share the downloaded file only if you choose.</p>
  <button type="button" className="secondary-button" disabled={busy} onClick={()=>void capture()}>{busy?"Collecting…":"Collect performance snapshot"}</button>
  {snapshot&&<><p role="status">Local performance snapshot ready.</p><button type="button" className="secondary-button" onClick={download}>Download performance snapshot</button><button type="button" className="secondary-button" onClick={()=>setSnapshot(null)}>Clear snapshot</button></>}
  {error&&<p role="status">Performance metrics are unavailable in this browser.</p>}
 </details>;
}
