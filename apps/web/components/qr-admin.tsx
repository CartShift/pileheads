"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import styles from "./marketing-workspace.module.css";
const {QR,publicUrl}=require("../lib/qr-links.cjs") as {QR:Record<string,{path:string;source:string}>;publicUrl:(key:string)=>string};
type Campaign={id:string;label:string;source:string;archived_at:string|null;url:string;sessions:number;starts:number;completions:number;rematches:number};
type Batch={batch:string;issued:number;consumed:number;revoked:number;available:number};
type Report={available:boolean;campaigns?:Campaign[]};
type Inventory={available:boolean;redemptionEnabled?:boolean;batches?:Batch[]};
async function request<T>(api:string,body:object):Promise<T>{
 const r=await fetch(api,{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const data=await r.json();if(!r.ok||data.ok!==true)throw Error("unavailable");return data as T;
}
export default function QrAdmin(){
 const [report,setReport]=useState<Report|null>(null),[inventory,setInventory]=useState<Inventory|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [label,setLabel]=useState(""),[source,setSource]=useState("retail_partner");
 const lock=useRef(false),id=useRef<string|null>(null);
 async function act(body:object,created=false){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  let saved=false;
  try{
   if((body as {action:string}).action!=="marketing_qr_list"){await request("/api/growth",body);saved=true;if(created){id.current=null;setLabel("");}}
   setReport(await request<Report>("/api/growth",{action:"marketing_qr_list"}));setMessage(saved?"Campaign saved.":"Campaign report refreshed.");
  }catch{setMessage(saved?"Campaign saved; reload to refresh.":"Campaign workspace unavailable or state changed. Reload before retrying.");}
  finally{lock.current=false;setBusy(false);}
 }
 async function batches(){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");setInventory(null);
  try{setInventory(await request<Inventory>("/api/account",{action:"owner_batch_summary"}));}
  catch{setMessage("Batch report unavailable or access denied.");}finally{lock.current=false;setBusy(false);}
 }
 async function download(url:string,name:string){try{
  const {printSvg}=await import("../lib/qr-print");
  const file=URL.createObjectURL(new Blob([printSvg(url)],{type:"image/svg+xml"}));
  const a=document.createElement("a");a.href=file;a.download="pileheads-"+name+".svg";document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(file),1000);setMessage("Public QR SVG created. Test the final printed size before distribution.");
 }catch{setMessage("Could not generate the QR file.");}}
 async function copy(url:string){try{await navigator.clipboard.writeText(url);setMessage("Public link copied.");}catch{setMessage("Copy the displayed URL manually.");}}
 return <main style={{maxWidth:960,margin:"40px auto",padding:"0 20px",fontFamily:"system-ui"}}>
 <Link href="/control-center">← Control Center</Link><h1>Physical QR & owner operations</h1>
 <section className={styles.workspace}><h2>Permanent print destinations</h2><p>Never recycle printed URLs. All links remain usable without an account.</p>
 {Object.keys(QR).map(key=><article key={key} className={styles.campaign}><strong>{key}</strong><a href={publicUrl(key)}>{publicUrl(key)}</a><div className={styles.actions}><button type="button" onClick={()=>void copy(publicUrl(key))}>Copy link</button><button type="button" onClick={()=>void download(publicUrl(key),key)}>Download QR SVG</button></div></article>)}
 <article className={styles.campaign}><strong>Inside-box owner card</strong><a href="https://pileheads.com/redeem">https://pileheads.com/redeem</a><div className={styles.actions}><button type="button" onClick={()=>void copy("https://pileheads.com/redeem")}>Copy link</button><button type="button" onClick={()=>void download("https://pileheads.com/redeem","redeem")}>Download QR SVG</button></div><small>Never encode the secret owner code in this link.</small></article></section>
 <section className={styles.workspace}><h2>Retail & creator campaigns</h2><p>Each registered partner receives a permanent, public campaign link into the game. Metrics are consented browser sessions over the last 30 days, not scans, people or sales.</p>
 <button type="button" disabled={busy} onClick={()=>void act({action:"marketing_qr_list"})}>Load campaigns</button>
 {report&&!report.available&&<p>Partner attribution is not configured.</p>}
 {report?.available&&<><form className={styles.form} onSubmit={e=>{e.preventDefault();if(!id.current)id.current=crypto.randomUUID();void act({action:"marketing_qr_create",id:id.current,label:label.trim(),source},true);}}>
 <fieldset disabled={busy}><legend>Register a public campaign</legend><label>Organization or creator brand / placement<input value={label} onChange={e=>setLabel(e.target.value)} required maxLength={100}/></label>
 <label>Channel<select value={source} onChange={e=>setSource(e.target.value)}><option value="retail_partner">Retail partner</option><option value="creator_qr">Creator</option></select></label><button type="submit">Create campaign link</button></fieldset></form>
 {report.campaigns?.map(c=><article className={styles.campaign} key={c.id}><strong>{c.label}</strong><small>{c.source} · {c.archived_at?"Archived":"Active"}</small><a style={{overflowWrap:"anywhere"}} href={c.url}>{c.url}</a><p>{c.sessions} sessions · {c.starts} starts · {c.completions} completions · {c.rematches} rematches</p><p>Completion / starts: {c.starts?Math.round(c.completions/c.starts*100)+"%":"—"}</p><div className={styles.actions}><button type="button" onClick={()=>void copy(c.url)}>Copy link</button><button type="button" onClick={()=>void download(c.url,c.id)}>Download QR SVG</button>{!c.archived_at&&<button type="button" disabled={busy} onClick={()=>void act({action:"marketing_qr_archive",id:c.id})}>Archive attribution</button>}</div></article>)}</>}
 <p>Archived links still open the game; new sessions no longer attach to that campaign.</p><Link href="/growth">Open full marketing dashboard</Link></section>
 <section className={styles.workspace}><h2>Owner-code batches</h2><p>Only aggregate counts. No code, hash or owner account is returned. Consumed and revoked counts can overlap.</p><button disabled={busy} type="button" onClick={()=>void batches()}>Load batches</button>
 {inventory&&!inventory.available&&<p>Owner schema not configured.</p>}
 {inventory?.available&&<><p>Redemption: {inventory.redemptionEnabled?"enabled":"disabled"}</p>{!inventory.batches?.length?<p>No issued codes.</p>:inventory.batches.map(b=><article key={b.batch} className={styles.campaign}><strong>{b.batch}</strong><p>{b.issued} issued · {b.consumed} consumed · {b.revoked} revoked · {b.available} unclaimed and active</p></article>)}</>}
 <p>Use the private offline batch generator and reviewed database import. Printing, revocation and issuance require operator approval.</p></section>
 <p role="status">{message}</p></main>
}
