"use client";
import {useRef,useState} from "react";
import styles from "./marketing-workspace.module.css";
type Campaign={id:string;workflow:string;title:string;state:string;source:string};
type Preview={campaign_revision:string;state:string};
type DeliveryStatus={emailEnabled:boolean;bufferSources:string[];deliveries:{campaign_revision:string;state:string;count:number}[];exports:{campaign_revision:string;state:string}[]};
async function request<T>(body:object):Promise<T>{
 const response=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok||data.ok!==true)throw Error("unavailable");return data as T;
}
export default function MarketingDelivery({campaigns,previews}:{campaigns:Campaign[];previews:Preview[]}){
 const [status,setStatus]=useState<DeliveryStatus|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 async function act(body:{action:string;id?:string},confirmation?:string){
  if(lock.current||confirmation&&!window.confirm(confirmation))return;
  lock.current=true;setBusy(true);setMessage("");
  let resultMessage="";
  try{
   if(body.action!=="marketing_delivery_status"){
    const r=await request<{state?:string;queued?:number}>(body);
    resultMessage=r.queued!==undefined?"Queued "+r.queued+" consent-checked candidate deliveries. No emails sent yet.":r.state?"Result: "+r.state.replaceAll("_"," ")+".":"Action recorded.";
   }
   setStatus(await request<DeliveryStatus>({action:"marketing_delivery_status"}));setMessage(resultMessage||"Provider status refreshed.");
  }catch{setMessage(resultMessage?resultMessage+" Refresh to see the current state.":"Action unavailable. Refresh before retrying; uncertain provider outcomes are not resent automatically.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className={styles.workspace} aria-labelledby="delivery-heading">
  <h4 id="delivery-heading">Delivery & publishing</h4>
  <p>Separate release gates apply. Marketing email is limited to verified deck consent, 20 attempts per UTC day, 200 per UTC month and one attempt per recipient in seven days. Buffer creates drafts only.</p>
  <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>void act({action:"marketing_delivery_status"})}>Refresh provider status</button></div>
  {status&&<>
   <p>Email: {status.emailEnabled?"live delivery configured":"disabled"} · Buffer: {status.bufferSources.length?status.bufferSources.join(", "):"disabled or no mapped channels"}</p>
   <div className={styles.actions}><button type="button" disabled={busy||!status.emailEnabled} onClick={()=>void act({action:"marketing_dispatch_one"},"Send at most one real approved physical-deck update to the next currently eligible subscriber?")}>Dispatch one real email</button></div>
   {campaigns.filter(c=>c.state==="approved").map(c=>{
    const counts=status.deliveries.filter(d=>d.campaign_revision===c.id);
    const exported=status.exports.find(e=>e.campaign_revision===c.id);
    const preview=previews.some(p=>p.campaign_revision===c.id&&p.state==="completed");
    return <article className={styles.campaign} key={c.id}><strong>{c.title}</strong>
     {c.workflow==="deck_update"?<>
      <p>{counts.length?counts.map(d=>d.state+": "+d.count).join(" · "):"No retained delivery rows."}</p>
      <button type="button" disabled={busy||!status.emailEnabled||!preview||counts.length>0} onClick={()=>void act({action:"marketing_queue_delivery",id:c.id},"Queue this approved revision for a maximum of 50 currently confirmed deck-update recipients? This does not send anything yet.")}>Queue real delivery</button>
     </>:<>
      <p>{exported?"Buffer: "+exported.state.replaceAll("_"," "):"Not exported."}</p>
      <button type="button" disabled={busy||!status.bufferSources.includes(c.source)||!!exported} onClick={()=>void act({action:"marketing_buffer_draft",id:c.id},"Create a Buffer draft using this approved content? It will not be published or scheduled.")}>Create Buffer draft</button>
     </>}
    </article>;
   })}
   <p>Delivery counts describe retained rows, not historical totals; unsubscribe removes linked recipient records. Unknown outcomes require manual provider reconciliation.</p>
  </>}
  <p role="status" aria-live="polite">{message}</p>
 </section>;
}
