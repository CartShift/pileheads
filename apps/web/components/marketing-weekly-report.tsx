"use client";
import {useRef,useState} from "react";
import styles from "./marketing-workspace.module.css";
type Week={period:string;starts:string;ends:string;sessions:number;opened:number;started:number;completed:number;rematches:number;inviteCopies:number;shares:number;startRate:number|null;completionRate:number|null;rematchRate:number|null};
type Report={available:boolean;weeks?:Week[];limitations?:string[];recommendations?:string[]};
const pct=(v:number|null)=>v===null?"—":Math.round(v*100)+"%";
const date=(v:string)=>new Date(v).toISOString().slice(0,10);
export default function MarketingWeeklyReport(){
 const [report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false);
 async function load(){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");setReport(null);
  try{
   const r=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"marketing_report"}),signal:AbortSignal.timeout(10000)});
   const data=await r.json();if(!r.ok||data.ok!==true)throw Error();setReport(data);
  }catch{setMessage("Weekly report unavailable.");}finally{lock.current=false;setBusy(false);}
 }
 return <section className={styles.workspace} aria-labelledby="weekly-heading">
  <h3 id="weekly-heading">Weekly growth intelligence</h3>
  <p>Compare the last two complete UTC weeks of existing opted-in session observations. No additional tracking.</p>
  <div><button type="button" disabled={busy} onClick={()=>void load()}>Load weekly report</button></div>
  {report&&!report.available&&<p>Consented session reporting is not configured.</p>}
  {report?.available&&<><div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Week (UTC)</th><th>Sessions</th><th>Starts</th><th>Completions</th><th>Completion rate</th><th>Rematches</th><th>Invite copies</th><th>Shares</th></tr></thead><tbody>
   {report.weeks?.map(w=><tr key={w.period}><th>{date(w.starts)} to {date(w.ends)} (exclusive)</th><td>{w.sessions}</td><td>{w.started}</td><td>{w.completed}</td><td>{pct(w.completionRate)}</td><td>{w.rematches}</td><td>{w.inviteCopies}</td><td>{w.shares}</td></tr>)}
  </tbody></table></div>{!!report.recommendations?.length&&<><h4>Suggested next experiments</h4><ul>{report.recommendations.map(v=><li key={v}>{v}</li>)}</ul></>}<ul>{report.limitations?.map(v=><li key={v}>{v}</li>)}</ul></>}
  <p role="status" aria-live="polite">{message}</p>
 </section>;
}
