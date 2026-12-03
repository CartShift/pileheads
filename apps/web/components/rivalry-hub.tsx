"use client";
import {useEffect,useState} from "react";
import Link from "./scene-link";
import {useExtendedRequest,type Rival} from "../lib/extended-rivalry-client";
import RivalryScore from "./rivalry-score";
import styles from "./player-rivalry.module.css";
type Props={mode:"lobby"|"host"|"round";code?:string;roomToken?:string;round?:number};
export default function RivalryHub({mode,code,roomToken,round}:Props){
 const [available,setAvailable]=useState(mode!=="lobby"),[rivals,setRivals]=useState<Rival[]|null>(null),[notice,setNotice]=useState(""),[showAll,setShowAll]=useState(false);
 const {busy,error,run}=useExtendedRequest();
 useEffect(()=>{
  if(mode!=="lobby")return;
  const c=new AbortController();
  void fetch("/api/account",{credentials:"same-origin",cache:"no-store",signal:c.signal}).then(r=>r.json()).then(data=>{if(!c.signal.aborted)setAvailable(data?.extendedRivalriesEnabled===true)}).catch(()=>{});
  return()=>c.abort()
 },[mode]);
 function load(){setNotice("");setRivals(null);void run(mode==="round"?"round":"list",mode==="round"?{code,roomToken,round}:{},r=>setRivals(r.rivals??[]))}
 useEffect(()=>{if(mode==="round"||(mode==="lobby"&&available))load();/* one fetch per committed terminal view or signed-in lobby entry */},[mode,available,code,round,roomToken]);
 function mutate(action:"challenge"|"dismiss"|"cancel",id:string){
  setNotice("");void run(action,action==="challenge"?{id,code,roomToken}:{id},()=>{
   setNotice(action==="challenge"?"Challenge sent inside PILEHEADS. It expires in 30 minutes.":action==="cancel"?"Challenge canceled.":"Challenge dismissed.");
   setRivals(old=>old?.map(r=>r.id!==id?r:{...r,outgoing:action==="challenge",challenge:null})??null)
  });
 }
 const sorted=[...(rivals??[])].sort((a,b)=>Number(!!b.challenge)-Number(!!a.challenge)||b.stats.games-a.stats.games||a.name.localeCompare(b.name));
 const visible=mode==="round"||showAll?sorted:sorted.slice(0,5);
 if(!available||(mode==="round"&&rivals?.length===0))return null;
 return <section className={styles.panel} aria-label={mode==="round"?"Rivalry updates":mode==="host"?"Invite a rival":"Your rivals"}>
  <h4>{mode==="round"?"Rivalry updates":mode==="host"?"Challenge a rival":"Your rivals"}</h4>
  {mode!=="round"&&<button type="button" className="secondary-button" disabled={busy} onClick={load}>{rivals?"Refresh rivals":"Load rivals"}</button>}
  {mode==="round"&&error&&<button type="button" className="secondary-button" disabled={busy} onClick={load}>Refresh rivalry updates</button>}
  {busy&&<p role="status">Loading rivalries…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {rivals&&rivals.length===0&&<p>{mode==="round"?"No qualifying shared result for this round.":"No active long-term rivals yet. Connect in your profile and agree to share."}</p>}
  {visible.map(r=><article key={r.id}>
   <h4>{r.name}</h4>{mode==="round"&&r.roundResult&&<p><strong>{r.roundResult.higher?"You ranked higher this round.":r.name+" ranked higher this round."}</strong></p>}{mode==="round"?<RivalryScore name={r.name} stats={r.stats}/>:<><p>Pairwise score: {r.stats.higher}–{r.stats.games-r.stats.higher} · {r.stats.games} shared rounds</p><details><summary>View rivalry stats</summary><RivalryScore name={r.name} stats={r.stats}/></details></>}
   {mode==="host"&&!r.outgoing&&!r.challenge&&<button type="button" className="primary-button" disabled={busy} onClick={()=>mutate("challenge",r.id)}>Invite {r.name} to this room</button>}
   {mode!=="round"&&r.outgoing&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>mutate("cancel",r.id)}>Cancel challenge to {r.name}</button>}
   {mode==="lobby"&&r.challenge&&<><a className="primary-button" href={"/play?room="+encodeURIComponent(r.challenge)}>Join {r.name}'s challenge</a><button type="button" className="secondary-button" disabled={busy} onClick={()=>mutate("dismiss",r.id)}>Dismiss challenge</button></>}
  </article>)}
  {mode!=="round"&&sorted.length>5&&<button type="button" className="secondary-button" onClick={()=>setShowAll(v=>!v)}>{showAll?"Show fewer rivals":"Show all loaded rivals ("+sorted.length+")"}</button>}
  {mode==="lobby"&&<Link href="/profile#hq-friends">Add friends &amp; manage rivalries</Link>}
 </section>;
}
