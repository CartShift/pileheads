"use client";
import {useRef,useState} from "react";
import {MARKETING_SOURCES} from "../lib/marketing-links";
import styles from "./marketing-workspace.module.css";
type Experiment={id:string;title:string;hypothesis:string;metric:string;source_a:string;source_b:string;starts_on:string;ends_on:string;state:string};
type Partner={id:string;brand:string;channel:string;stage:string;next_action:string};
type Planning={experiments:Experiment[];partners:Partner[];limit:number};
type Comparison={available:boolean;partial?:boolean;enoughObservations?:boolean;minimumPerArm?:number;arms?:{source:string;numerator:number;denominator:number;rate:number|null}[];reason?:string};
const channels=["instagram","tiktok","youtube","community","retail","other"];
const stages=["research","reviewed","conversation","pilot","active","closed"];
const date=(v:number)=>new Date(v).toISOString().slice(0,10);
const pct=(v:number|null)=>v===null?"—":Math.round(v*100)+"%";
async function request<T>(body:object):Promise<T>{
 const r=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const data=await r.json();if(!r.ok||data.ok!==true)throw Error("unavailable");return data as T;
}
function PartnerRow({partner:p,busy,save}:{partner:Partner;busy:boolean;save:(to:string,nextAction:string)=>void}){
 const [stage,setStage]=useState(p.stage),[next,setNext]=useState(p.next_action);
 return <article className={styles.campaign}><strong>{p.brand}</strong><small>{p.channel} · saved stage: {p.stage}</small>
  <label>Stage<select disabled={busy} value={stage} onChange={e=>setStage(e.target.value)}>{stages.map(x=><option key={x}>{x}</option>)}</select></label>
  <label>Next action<input disabled={busy} value={next} maxLength={300} onChange={e=>setNext(e.target.value)}/></label>
  <button type="button" disabled={busy} onClick={()=>save(stage,next.trim())}>Save partner</button>
 </article>;
}
export default function MarketingPlanning(){
 const [data,setData]=useState<Planning|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [reports,setReports]=useState<Record<string,Comparison>>({});
 const lock=useRef(false),experimentId=useRef<string|null>(null),partnerId=useRef<string|null>(null);
 const [title,setTitle]=useState(""),[hypothesis,setHypothesis]=useState(""),[metric,setMetric]=useState("completion_rate"),[a,setA]=useState("instagram"),[b,setB]=useState("community"),[start,setStart]=useState(()=>date(Date.now())),[end,setEnd]=useState(()=>date(Date.now()+7*86400000));
 const [brand,setBrand]=useState(""),[channel,setChannel]=useState("instagram"),[next,setNext]=useState("");
 async function act(body:{action:string;id?:string;[k:string]:unknown},success:string){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  let saved=false;
  try{
   if(body.action==="marketing_experiment_report"){
    const result=await request<Comparison>(body);setReports(old=>({...old,[body.id!]:result}));setMessage("Comparison loaded.");return;
   }
   if(body.action!=="marketing_planning_list"){await request(body);saved=true;if(body.action==="marketing_experiment_create"){experimentId.current=null;setTitle("");setHypothesis("");}if(body.action==="marketing_partner_create"){partnerId.current=null;setBrand("");setNext("");}}
   const result=await request<Planning>({action:"marketing_planning_list"});setData(result);
   if(experimentId.current&&result.experiments.some(x=>x.id===experimentId.current)){experimentId.current=null;setTitle("");setHypothesis("");}
   if(partnerId.current&&result.partners.some(x=>x.id===partnerId.current)){partnerId.current=null;setBrand("");setNext("");}
   setMessage(success);
  }catch{setMessage(saved?"Action saved; reload the planning workspace.":"Action unavailable or state changed. Reload before retrying.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className={styles.workspace} aria-labelledby="planning-heading">
  <h3 id="planning-heading">Experiments & partnerships</h3>
  <p>Operator-managed source comparisons and organization-level collaboration pipeline. No automated outreach or new player tracking.</p>
  <div><button type="button" disabled={busy} onClick={()=>void act({action:"marketing_planning_list"},"Planning workspace refreshed.")}>Load planning workspace</button></div>
  <form className={styles.form} onSubmit={e=>{e.preventDefault();if(!experimentId.current)experimentId.current=crypto.randomUUID();void act({action:"marketing_experiment_create",id:experimentId.current,title:title.trim(),hypothesis:hypothesis.trim(),metric,sourceA:a,sourceB:b,startsOn:start,endsOn:end},"Comparison plan saved.");}}>
   <fieldset disabled={busy}><legend>Plan a source comparison</legend>
    <label>Title<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Hypothesis<textarea required maxLength={500} rows={3} value={hypothesis} onChange={e=>setHypothesis(e.target.value)}/></label>
    <div className={styles.fields}>
     <label>Primary metric<select value={metric} onChange={e=>setMetric(e.target.value)}><option value="completion_rate">Completion / starts</option><option value="start_rate">Starts / play opens</option><option value="invite_join_rate">Joins / invitation entries</option></select></label>
     <label>Source A<select value={a} onChange={e=>setA(e.target.value)}>{MARKETING_SOURCES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Source B<select value={b} onChange={e=>setB(e.target.value)}>{MARKETING_SOURCES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Start (UTC)<input type="date" required value={start} onChange={e=>setStart(e.target.value)}/></label>
     <label>End, exclusive (UTC)<input type="date" required value={end} onChange={e=>setEnd(e.target.value)}/></label>
    </div>
    <p>Observational comparison, not randomized A/B testing. Choose different sources and a window up to 30 days. At least 20 denominator observations per source before interpreting results.</p>
    <button type="submit" disabled={a===b}>Save comparison plan</button>
   </fieldset>
  </form>
  {data&&<><h4>Recent comparison plans</h4>{!data.experiments.length&&<p>No plans yet.</p>}
   {data.experiments.map(x=>{
    const report=reports[x.id];
    const states=x.state==="planned"?["running","archived"]:x.state==="running"?["closed","archived"]:x.state==="closed"?["archived"]:[];
    return <article className={styles.campaign} key={x.id}><strong>{x.title}</strong><small>{x.state} · {x.source_a} vs {x.source_b} · {String(x.starts_on).slice(0,10)} to {String(x.ends_on).slice(0,10)} (exclusive)</small>
     <p>{x.hypothesis}</p><p>Metric: {x.metric.replaceAll("_"," ")}</p>
     <div className={styles.actions}>{states.map(to=><button type="button" key={to} disabled={busy} onClick={()=>void act({action:"marketing_experiment_state",id:x.id,from:x.state,to},"Comparison state updated.")}>{to==="running"?"Mark running":to==="closed"?"Close comparison":"Archive"}</button>)}
      {["running","closed"].includes(x.state)&&<button type="button" disabled={busy} onClick={()=>void act({action:"marketing_experiment_report",id:x.id},"Comparison loaded.")}>Load comparison</button>}
     </div>
     {report&&!report.available&&<p>Comparison data unavailable or outside retention window.</p>}
     {report?.available&&<><p>{report.partial?"Window still open. ":""}{report.enoughObservations?"Descriptive minimum reached; differences may be confounded.":"Insufficient observations per source."}</p>{report.arms?.map(arm=><p key={arm.source}>{arm.source}: {arm.numerator}/{arm.denominator} ({pct(arm.rate)})</p>)}</>}
    </article>;
   })}
  </>}
  <form className={styles.form} onSubmit={e=>{e.preventDefault();if(!partnerId.current)partnerId.current=crypto.randomUUID();void act({action:"marketing_partner_create",id:partnerId.current,brand:brand.trim(),channel,nextAction:next.trim()},"Partner saved.");}}>
   <fieldset disabled={busy}><legend>Add organization or creator brand</legend>
    <label>Public brand or organization label<input required maxLength={100} value={brand} onChange={e=>setBrand(e.target.value)}/></label>
    <label>Channel<select value={channel} onChange={e=>setChannel(e.target.value)}>{channels.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Next action<input maxLength={300} value={next} onChange={e=>setNext(e.target.value)}/></label>
    <p>Store brand labels and business actions only. No private names, email addresses, phone numbers, profile links, or conversation details.</p>
    <button type="submit">Add partner</button>
   </fieldset>
  </form>
  {data&&<><h4>Recent partners</h4>{!data.partners.length&&<p>No partners yet.</p>}{data.partners.map(p=><PartnerRow key={p.id+":"+p.stage+":"+p.next_action} partner={p} busy={busy} save={(to,nextAction)=>void act({action:"marketing_partner_update",id:p.id,from:p.stage,to,nextAction},"Partner updated.")}/>)}</>}
  <p role="status" aria-live="polite">{message}</p>
 </section>;
}
