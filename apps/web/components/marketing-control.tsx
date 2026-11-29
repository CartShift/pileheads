"use client";
import {useState} from "react";
import MarketingWorkspace from "./marketing-workspace";
import MarketingWeeklyReport from "./marketing-weekly-report";
import MarketingAcquisition from "./marketing-acquisition";
import MarketingPlanning from "./marketing-planning";
import {marketingCampaignLink,MARKETING_SOURCES,MARKETING_MEDIUMS,MARKETING_CAMPAIGNS} from "../lib/marketing-links";

type Status={ok:true;previewEnabled:boolean;workspaceEnabled:boolean;deliveryEnabled:boolean;deliverySchemaReady:boolean;planningReady:boolean;workflows:{id:string;channel:string;purpose:string;state:string}[]};
type Preview={ok:true;candidateCount:number;limitations:string[]};
async function request<T>(body:object):Promise<T>{
  const response=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("unavailable");
  const data=await response.json();if(data.ok!==true)throw Error("unavailable");
  return data as T;
}
export default function MarketingControl(){
  const [status,setStatus]=useState<Status|null>(null);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [source,setSource]=useState<string>("instagram");
  const [medium,setMedium]=useState<string>("organic_social");
  const [campaign,setCampaign]=useState<string>("playtest");
  const link=marketingCampaignLink(source,medium,campaign);
  async function load(kind:"status"|"preview"){
    if(busy)return;setBusy(true);setMessage("");
    if(kind==="status"){setStatus(null);setPreview(null);}else setPreview(null);
    try{
      if(kind==="status")setStatus(await request<Status>({action:"marketing_status"}));
      else setPreview(await request<Preview>({action:"marketing_preview",workflow:"deck_update"}));
    }catch{setMessage("Marketing request unavailable or access denied.");}
    finally{setBusy(false);}
  }
  return <section aria-labelledby="marketing-heading" style={{margin:"24px 0",border:"1px solid currentColor",borderRadius:12,padding:16,display:"grid",gridTemplateColumns:"minmax(0,1fr)",minWidth:0,gap:12}}>
    <h2 id="marketing-heading" style={{margin:0}}>Marketing automation</h2>
    <p style={{margin:0}}>Operator planning, audience preview, approved campaigns and gated provider actions.</p>
    <div><button type="button" disabled={busy} onClick={()=>void load("status")}>Load automation status</button></div>
    {status&&<>
      <p>Audience preview: {status.previewEnabled?"enabled":"disabled"} · Deck email delivery: {status.deliveryEnabled?"enabled":"disabled"}</p>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Workflow</th><th>Channel</th><th>State</th></tr></thead><tbody>
        {status.workflows.map(w=><tr key={w.id}><td>{w.id.replaceAll("_"," ")}</td><td>{w.channel}</td><td>{w.state.replaceAll("_"," ")}</td></tr>)}
      </tbody></table></div>
      <div><button type="button" disabled={busy||!status.previewEnabled} onClick={()=>void load("preview")}>Preview deck-update audience</button></div>
      {preview&&<div><strong>{preview.candidateCount} confirmed candidate requests</strong><ul>{preview.limitations.map(x=><li key={x}>{x}</li>)}</ul></div>}
    </>}
    {status?.workspaceEnabled&&<MarketingWorkspace previewEnabled={status.previewEnabled} deliverySchemaReady={status.deliverySchemaReady}/>}
    <MarketingWeeklyReport/>
    <MarketingAcquisition/>
    {status?.planningReady&&<MarketingPlanning/>}
    <h3 style={{margin:0}}>Campaign link builder</h3>
    <p style={{margin:0}}>Use existing approved attribution categories. No additional tracking or automatic publishing.</p>
    <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
      <label>Source <select value={source} onChange={e=>setSource(e.target.value)}>{MARKETING_SOURCES.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Medium <select value={medium} onChange={e=>setMedium(e.target.value)}>{MARKETING_MEDIUMS.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Campaign <select value={campaign} onChange={e=>setCampaign(e.target.value)}>{MARKETING_CAMPAIGNS.map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    <label>Campaign URL <input readOnly value={link??""} style={{width:"100%",boxSizing:"border-box"}} onFocus={e=>e.target.select()}/></label>
    <div><button type="button" disabled={!link} onClick={async()=>{try{if(!link)return;await navigator.clipboard.writeText(link);setMessage("Campaign URL copied.");}catch{setMessage("Select and copy the campaign URL manually.");}}}>Copy link</button></div>
    <p role="status">{message}</p>
  </section>;
}
