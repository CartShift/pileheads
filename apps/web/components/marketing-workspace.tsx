"use client";
import {useState,useRef} from "react";
import {MARKETING_SOURCES,MARKETING_MEDIUMS,MARKETING_CAMPAIGNS} from "../lib/marketing-links";
import styles from "./marketing-workspace.module.css";
import MarketingDelivery from "./marketing-delivery";
const Handoff=require("../lib/marketing-handoff.cjs") as {parseHandoff:(text:string)=>{title:string;content:string;source:string;medium:string;campaign:string;scheduledFor:string;creativeFingerprint:string}};
type Campaign={id:string;workflow:"deck_update"|"social_post";title:string;content:string;source:string;medium:string;campaign:string;scheduled_for:string;state:"draft"|"approved"|"archived";url:string;creative_fingerprint?:string|null};
type Job={id:string;campaign_revision:string;state:string;candidate_count:string|null;due_at:string};
type Workspace={campaigns:Campaign[];jobs:Job[];limit:number};
const localDate=()=>{const d=new Date(Date.now()+3600000);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const displayDate=(s:string)=>{const d=new Date(s);return Number.isNaN(d.getTime())?"Unknown":d.toLocaleString()};
async function request<T>(body:object):Promise<T>{
 const response=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const data=await response.json();if(!response.ok||data.ok!==true)throw Error("unavailable");return data as T;
}
export default function MarketingWorkspace({previewEnabled,deliverySchemaReady}:{previewEnabled:boolean;deliverySchemaReady:boolean}){
 const [workspace,setWorkspace]=useState<Workspace|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false),revision=useRef<string|null>(null);
 const [workflow,setWorkflow]=useState<Campaign["workflow"]>("deck_update");
 const [title,setTitle]=useState(""),[content,setContent]=useState(""),[scheduled,setScheduled]=useState(localDate);
 const [source,setSource]=useState("instagram"),[medium,setMedium]=useState("organic_social"),[campaign,setCampaign]=useState("playtest");
 const [creativeJson,setCreativeJson]=useState(""),[creativeFingerprint,setCreativeFingerprint]=useState<string|null>(null);
 async function act(body:object,success:string,created=false){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  let saved=false;
  try{
   if((body as {action:string}).action!=="marketing_list"){await request(body);saved=true;if(created){revision.current=null;setTitle("");setContent("");setCreativeFingerprint(null);setCreativeJson("");}}
   const next=await request<Workspace>({action:"marketing_list"});setWorkspace(next);if(revision.current&&next.campaigns.some(c=>c.id===revision.current))revision.current=null;setMessage(success);
  }catch{setMessage(saved?"Action saved; reload to refresh the workspace.":"Action unavailable or state changed. Reload before retrying; drafts are immutable.");}
  finally{lock.current=false;setBusy(false);}
 }
 function create(e:React.FormEvent){
  e.preventDefault();const d=new Date(scheduled);if(Number.isNaN(d.getTime())){setMessage("Choose a valid date.");return;}
  if(!revision.current)revision.current=crypto.randomUUID();
  const attribution=workflow==="deck_update"?{source:"deck_updates",medium:"email",campaign:"deck_update"}:{source,medium,campaign};
  void act({action:"marketing_create",id:revision.current,workflow,title:title.trim(),content:content.trim(),...attribution,scheduledFor:d.toISOString(),...(workflow==="social_post"&&creativeFingerprint?{creativeFingerprint}:{})},"Draft saved.",true);
 }
 function importCreative(){
  if(busy)return;
  try{
   const p=Handoff.parseHandoff(creativeJson),d=new Date(p.scheduledFor);
   setWorkflow("social_post");setTitle(p.title);setContent(p.content);setSource(p.source);setMedium(p.medium);setCampaign(p.campaign);
   setScheduled(new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16));
   setCreativeFingerprint(p.creativeFingerprint);
   setMessage("Creative copy imported into a new draft. Review again and attach the original approved media in Buffer.");
  }catch{setMessage("Invalid or expired creative handoff. No draft saved.");}
 }
 async function exportPost(c:Campaign){
  try{await navigator.clipboard.writeText(c.content+"\n\n"+c.url);setMessage("Approved content copied for manual publishing. Nothing was posted.");}
  catch{setMessage("Copy the displayed content and link manually.");}
 }
 return <div className={styles.workspace}>
  <header><h3>Campaign studio</h3><p>Draft, approve, preview, and export. Delivery is separately gated and only available for confirmed deck-update subscribers.</p></header>
  <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>void act({action:"marketing_list"},"Workspace refreshed.")}>Load campaigns</button><button type="button" disabled={busy||!previewEnabled} onClick={()=>void act({action:"marketing_run"},"Due preview batch processed. No messages sent.")}>Run due previews</button></div>
  <form className={styles.form} onSubmit={create}>
   <fieldset disabled={busy}>
    <legend>Create immutable campaign draft</legend>
    <div className={styles.fields}>
     <label>Workflow<select value={workflow} onChange={e=>{setWorkflow(e.target.value as Campaign["workflow"]);setCreativeFingerprint(null);}}><option value="deck_update">Deck update email</option><option value="social_post">Social content</option></select></label>
     <label>Planned date (local)<input type="datetime-local" value={scheduled} onChange={e=>setScheduled(e.target.value)} required/></label>
     {workflow==="social_post"?<><label>Source<select value={source} onChange={e=>{setSource(e.target.value);setCreativeFingerprint(null);}}>{MARKETING_SOURCES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Medium<select value={medium} onChange={e=>{setMedium(e.target.value);setCreativeFingerprint(null);}}>{MARKETING_MEDIUMS.map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Campaign<select value={campaign} onChange={e=>{setCampaign(e.target.value);setCreativeFingerprint(null);}}>{MARKETING_CAMPAIGNS.map(x=><option key={x}>{x}</option>)}</select></label></>:<p>Email attribution: deck_updates / email / deck_update</p>}
    </div>
    <label>Title<input value={title} onChange={e=>{setTitle(e.target.value);setCreativeFingerprint(null);}} maxLength={100} required/></label>
    <label>Content<textarea value={content} onChange={e=>{setContent(e.target.value);setCreativeFingerprint(null);}} maxLength={1600} rows={5} required/></label>
    {creativeFingerprint&&<p>Creative reference: {creativeFingerprint}. Editing copy or attribution removes the reference.</p>}
    <p>Use approved public copy only. Do not paste personal details or credentials. Create a new revision to edit an existing draft.</p>
    <button type="submit">Save draft</button>
   </fieldset>
  </form>
  <details><summary>Import Creative Studio handoff</summary><label>Handoff JSON<textarea rows={4} maxLength={6000} disabled={busy} value={creativeJson} onChange={e=>setCreativeJson(e.target.value)}/></label><button type="button" disabled={busy||!creativeJson} onClick={importCreative}>Import copy into draft</button><p>Imports copy and a reference fingerprint only; media and approval must be checked separately.</p></details>
  {workspace&&<><h4>Recent campaigns ({workspace.campaigns.length}, max {workspace.limit})</h4>
   {!workspace.campaigns.length&&<p>No campaign drafts yet.</p>}
   {workspace.campaigns.map(c=>{
    const job=workspace.jobs.find(j=>j.campaign_revision===c.id);
    return <article className={styles.campaign} key={c.id}>
     <div className={styles.heading}><strong>{c.title}</strong><span>{c.state}</span></div>
     <small>{c.workflow.replaceAll("_"," ")} · {displayDate(c.scheduled_for)}</small>
     {c.creative_fingerprint&&<small>Creative reference: {c.creative_fingerprint}</small>}
     <p className={styles.copy}>{c.content}</p><a href={c.url} target="_blank" rel="noreferrer">{c.url}</a>
     {job&&<p>Preview: {job.state}{job.candidate_count!==null?" · "+job.candidate_count+" confirmed candidate requests":""}. Not a delivery list.</p>}
     <div className={styles.actions}>
      {c.state==="draft"&&<button type="button" disabled={busy} onClick={()=>void act({action:"marketing_approve",id:c.id},"Revision approved for preview or manual handoff only.")}>Approve revision</button>}
      {c.state==="approved"&&c.workflow==="deck_update"&&!job&&<button type="button" disabled={busy||!previewEnabled} onClick={()=>void act({action:"marketing_enqueue",id:c.id},"Aggregate preview queued.")}>Queue preview</button>}
      {c.state==="approved"&&c.workflow==="social_post"&&<button type="button" disabled={busy} onClick={()=>void exportPost(c)}>Copy approved post</button>}
      {c.state!=="archived"&&<button type="button" disabled={busy} onClick={()=>void act({action:"marketing_archive",id:c.id},"Campaign archived.")}>Archive</button>}
     </div>
    </article>;
   })}
  </>}
  {deliverySchemaReady&&<MarketingDelivery campaigns={workspace?.campaigns??[]} previews={workspace?.jobs??[]}/>}
  <p role="status" aria-live="polite">{message}</p>
 </div>;
}
