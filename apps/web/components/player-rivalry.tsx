"use client";
import {useEffect,useRef,useState} from "react";
import Link from "./scene-link";
import styles from "./player-rivalry.module.css";
import ExtendedRivalryConsent from "./extended-rivalry-consent";
type Stats={games:number;wins:number;losses:number;streak:number;recent:("W"|"L")[]};
type State={ok:true;active:boolean;optedIn:boolean;windowDays?:number;stats?:Stats};
type Action="rivalry-status"|"rivalry-enable"|"rivalry-disable";
export default function PlayerRivalry({friend,enabled,extendedAvailable=false,extendedEnabled=false}:{friend:{id:string;name:string};enabled:boolean;extendedAvailable?:boolean;extendedEnabled?:boolean}){
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[confirm,setConfirm]=useState(false);
 const lock=useRef<AbortController|null>(null),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;lock.current?.abort();lock.current=null}},[]);
 async function request(action:Action){
  if(lock.current)return;
  const controller=new AbortController();lock.current=controller;setBusy(true);setError("");setState(null);
  const timeout=setTimeout(()=>controller.abort(),10000);
  try{
   const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action,id:friend.id}),signal:controller.signal});
   const data=await res.json() as State;
   if(!res.ok||data.ok!==true||typeof data.active!=="boolean"||typeof data.optedIn!=="boolean"||(data.active&&(!data.stats||data.windowDays!==90)))throw Error();
   if(mounted.current&&!controller.signal.aborted){setState(data);setConfirm(false)}
  }catch{if(mounted.current)setError("Rivalry unavailable. Refresh to try again, or stop sharing.")}
  finally{clearTimeout(timeout);if(lock.current===controller){lock.current=null;if(mounted.current)setBusy(false)}}
 }
 const s=enabled&&state?.active?state.stats:null;
 return <section className={styles.panel} aria-label={"Rivalry with "+friend.name}>
  <p className={styles.eyebrow}>THE NEVER-ENDING RIVALRY</p><h4>{friend.name} vs you</h4>
  <p className={styles.note}>Last 90 days · saved two-player human rounds after both opt in. Both players must also choose to save each round.</p>
  {!enabled?<p role="status">Rivalries are paused. You can still stop sharing.</p>:!state?<button className="hq-secondary" type="button" disabled={busy} onClick={()=>void request("rivalry-status")}>Load rivalry</button>:!state.active?<p role="status">{state.optedIn?"Waiting for your friend to opt in.":"Both players need to choose to share rivalry results."}</p>:s&&<>
   <div className={styles.score}><div><small>YOU</small><strong>{s.wins}</strong></div><span>VS</span><div><small>{friend.name}</small><strong>{s.losses}</strong></div></div>
   {s.games>0?<><div className={styles.bar} aria-hidden="true"><div style={{width:(100*s.wins/s.games)+"%"}}/></div><p>{Math.round(100*s.wins/s.games)}% win rate · {s.games} rounds</p><p>{s.streak>0?`On a ${s.streak}-win streak!`:`Your rival won ${Math.abs(s.streak)} in a row.`}</p>
   <div className={styles.recent} aria-label="Recent encounters, newest first">{s.recent.map((v,i)=><span key={i} data-win={v==="W"} aria-label={v==="W"?"Win":"Loss"}>{v}</span>)}</div></>:<p>No qualifying rounds yet. Start your rivalry at the table.</p>}
   <Link href="/play#private-table" className="hq-primary">Challenge again</Link><p className={styles.note}>Create a room and share the invitation with your rival.</p>
  </>}
  {enabled&&state&&!state.active&&!state.optedIn&&<button type="button" className="hq-primary" disabled={busy} onClick={()=>void request("rivalry-enable")}>Agree to share rivalry stats</button>}
  {enabled&&state&&<button type="button" className="hq-secondary" disabled={busy} onClick={()=>void request("rivalry-status")}>Refresh rivalry</button>}
  {confirm?<div><p>Stop sharing? Both views reset and both players must opt in again.</p><button type="button" className="hq-secondary" disabled={busy} onClick={()=>void request("rivalry-disable")}>Confirm stop sharing</button> <button type="button" className="hq-secondary" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button></div>:<button type="button" className="hq-secondary" disabled={busy} onClick={()=>setConfirm(true)}>Stop sharing rivalry</button>}
  {extendedAvailable&&(state?.active||!extendedEnabled)&&<ExtendedRivalryConsent key={friend.id} friend={friend} enabled={extendedEnabled}/>}
  {busy&&<p role="status">Updating rivalry…</p>}{error&&<p role="alert">{error}</p>}
 </section>;
}
