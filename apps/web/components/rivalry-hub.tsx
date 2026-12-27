"use client";
import {useEffect,useRef,useState} from "react";
import {useExtendedRequest,type Rival} from "../lib/extended-rivalry-client";
import RivalryScore from "./rivalry-score";
import styles from "./player-rivalry.module.css";
type Props={mode:"lobby"|"host"|"round";code?:string;roomToken?:string;round?:number;selectedRival?:string|null;onChallenge?:(rival:Rival)=>void;creating?:boolean};
export default function RivalryHub({mode,code,roomToken,round,selectedRival,onChallenge,creating=false}:Props){
 const [available,setAvailable]=useState(false),[rivals,setRivals]=useState<Rival[]|null>(null),[notice,setNotice]=useState(""),[showAll,setShowAll]=useState(false),[filter,setFilter]=useState("");
 const {busy,error,run}=useExtendedRequest();
 const lastLoad=useRef(0);
 useEffect(()=>{
  const c=new AbortController();
  void fetch("/api/account",{credentials:"same-origin",cache:"no-store",signal:c.signal}).then(r=>r.json()).then(data=>{if(!c.signal.aborted)setAvailable(data?.extendedRivalriesEnabled===true)}).catch(()=>{});
  return()=>c.abort()
 },[mode]);
 function load(){lastLoad.current=Date.now();setNotice("");void run(mode==="round"?"round":"list",mode==="round"?{code,roomToken,round}:{},r=>setRivals(r.rivals??[]))}
 useEffect(()=>{if(available)load();/* one fetch per committed terminal view or signed-in lobby entry */},[mode,available,code,round,roomToken]);
 function mutate(action:"challenge"|"dismiss"|"cancel",id:string){
  setNotice("");void run(action,action==="challenge"?{id,code,roomToken}:{id},()=>{
   setNotice(action==="challenge"?"Challenge sent inside PILEHEADS. It expires in 30 minutes.":action==="cancel"?"Challenge canceled.":"Challenge dismissed.");
   setRivals(old=>old?.map(r=>r.id!==id?r:{...r,outgoing:action==="challenge",challenge:null})??null)
  });
 }
 const sorted=(rivals??[]).toSorted((a,b)=>Number(!!b.challenge)-Number(!!a.challenge)||Number(b.id===selectedRival)-Number(a.id===selectedRival)||b.stats.games-a.stats.games||a.name.localeCompare(b.name));
 const filtered=filter.trim()?sorted.filter(r=>r.name.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())):sorted;
 const visible=mode==="round"||showAll||filter.trim()?filtered:filtered.filter((r,i)=>i<3||r.id===selectedRival||!!r.challenge);
 useEffect(()=>{if(mode!=="lobby"||!available)return;const refresh=()=>{if(!document.hidden&&Date.now()-lastLoad.current>15000)load()};window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh)},[mode,available]);
 if(!available&&mode==="host")return <p>Sign in to challenge a saved rival. You can invite anyone with the room link.</p>;
 if(!available||(mode==="round"&&rivals?.length===0))return null;
 return <section className={styles.panel} aria-label={mode==="round"?"Rivalry updates":mode==="host"?"Invite a rival":"Your rivals"}>
  <h4>{mode==="round"?"Rivalry updates":mode==="host"?"Challenge a rival":"Your rivals"}</h4>
  {mode==="lobby"&&<p className={styles.note}>Pick a rival. Settle the score.</p>}
  {error&&<button type="button" className="secondary-button" disabled={busy} onClick={load}>Try again</button>}
  {busy&&!rivals&&<p role="status">Loading rivalries…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {rivals&&rivals.length===0&&<p>{mode==="round"?"No qualifying shared result for this round.":"No rivals yet. Add a friend and play together to start keeping score."}</p>}
  {selectedRival&&rivals&&!rivals.some(r=>r.id===selectedRival)&&<p role="status">This rival is no longer available. Choose another friend.</p>}
  {mode!=="round"&&sorted.length>3&&<label>Find a rival <input type="search" value={filter} maxLength={24} onChange={e=>setFilter(e.target.value)} placeholder="Search names"/></label>}
  {!error&&filter.trim()&&visible.length===0&&<p role="status">No loaded rivals match that name. <button type="button" className="learn-button" onClick={()=>setFilter("")}>Clear search</button></p>}
  {!error&&visible.map(r=><article className={styles.rivalRow} data-selected={r.id===selectedRival} key={r.id}>
   <div className={styles.rivalHeading}><span className={styles.avatar} aria-hidden="true">{Array.from(r.name.trim()||"?")[0].toUpperCase()}</span><strong>{r.name}</strong>{r.challenge&&<span className={styles.incoming}>Challenge received</span>}</div>{mode==="round"&&r.roundResult&&<p><strong>{r.roundResult.higher?"You ranked higher this round.":r.name+" ranked higher this round."}</strong></p>}{mode==="round"?<RivalryScore name={r.name} stats={r.stats}/>:<><p>Pairwise score: {r.stats.higher}–{r.stats.games-r.stats.higher} · {r.stats.games} shared rounds</p><details><summary>View rivalry stats</summary><RivalryScore name={r.name} stats={r.stats}/></details></>}
   {mode==="lobby"&&onChallenge&&!r.outgoing&&!r.challenge&&<button type="button" className="primary-button" disabled={busy||creating} onClick={()=>onChallenge(r)}>Challenge {r.name}</button>}
   {mode==="host"&&!r.outgoing&&!r.challenge&&<button type="button" className="primary-button" disabled={busy||creating} onClick={()=>mutate("challenge",r.id)}>Invite {r.name} to this room</button>}
   {mode!=="round"&&r.outgoing&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>mutate("cancel",r.id)}>Cancel challenge to {r.name}</button>}
   {mode==="lobby"&&r.challenge&&<><a className="primary-button" href={"/play?room="+encodeURIComponent(r.challenge)}>Join {r.name}'s challenge</a><button type="button" className="secondary-button" disabled={busy} onClick={()=>mutate("dismiss",r.id)}>Dismiss challenge</button></>}
  </article>)}
  {mode!=="round"&&sorted.length>3&&!filter.trim()&&<button type="button" className="secondary-button" onClick={()=>setShowAll(v=>!v)}>{showAll?"Show fewer rivals":"Show all loaded rivals ("+sorted.length+")"}</button>}
  {mode!=="round"&&rivals&&<button type="button" className="learn-button" disabled={busy||creating} onClick={load}>Refresh rivals</button>}

 </section>;
}
