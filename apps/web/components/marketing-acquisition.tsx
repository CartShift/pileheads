"use client";
import {useRef,useState} from "react";
import styles from "./marketing-workspace.module.css";
type Metrics={sessions:number;opened:number;started:number;completed:number;rematches:number;invite_actions:number;invite_entries:number;invite_joins:number;result_shares:number;completionRate:number|null;inviteJoinRate:number|null};
type Group=Metrics&{source:string;medium:string;campaign:string};
type Report={available:boolean;groups?:Group[];referral?:Metrics;limitations?:string[]};
const pct=(v:number|null)=>v===null?"—":Math.round(v*100)+"%";
export default function MarketingAcquisition(){
 const [report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 async function load(){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");setReport(null);
  try{
   const r=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"marketing_acquisition"}),signal:AbortSignal.timeout(10000)});
   const data=await r.json();if(!r.ok||data.ok!==true)throw Error();setReport(data);
  }catch{setMessage("Acquisition report unavailable.");}finally{lock.current=false;setBusy(false);}
 }
 return <section className={styles.workspace} aria-labelledby="acquisition-heading">
  <h3 id="acquisition-heading">Acquisition & referral funnel</h3>
  <p>Last 30 days of current-notice, opted-in session observations. No individual sender tracking.</p>
  <div><button type="button" disabled={busy} onClick={()=>void load()}>Load acquisition report</button></div>
  {report&&!report.available&&<p>Consented session reporting is not configured.</p>}
  {report?.available&&<>
   {report.referral&&<div className={styles.campaign}><strong>Tagged player referrals</strong><p>{report.referral.sessions} sessions · {report.referral.started} starts · {report.referral.completed} completions</p><p>{report.referral.invite_joins} observed joins / {report.referral.invite_entries} invitation-entry sessions ({pct(report.referral.inviteJoinRate)})</p><small>These are receiving sessions, not a count of referrals sent.</small></div>}
   {!report.groups?.length?<p>No retained observations in this window. This does not establish zero traffic.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Source / medium / campaign</th><th>Sessions</th><th>Starts</th><th>Completions</th><th>Completion rate</th><th>Invite joins</th><th>Shares</th></tr></thead><tbody>
    {report.groups.map(g=><tr key={[g.source,g.medium,g.campaign].join("/")}><th>{g.source} / {g.medium} / {g.campaign}</th><td>{g.sessions}</td><td>{g.started}</td><td>{g.completed}</td><td>{pct(g.completionRate)}</td><td>{g.invite_joins}/{g.invite_entries}</td><td>{g.result_shares}</td></tr>)}
   </tbody></table></div>}
   <ul>{report.limitations?.map(v=><li key={v}>{v}</li>)}</ul>
  </>}
  <p role="status" aria-live="polite">{message}</p>
 </section>;
}
