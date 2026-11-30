"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import styles from "./local-trophies.module.css";
type State={version:1;enabled:boolean;earned:string[]};
const Core=require("../lib/local-trophies-core.cjs") as {KEY:string;TROPHIES:{id:string;name:string;description:string}[];decode:(raw:string|null)=>State};
export default function LocalTrophies(){
 const [state,setState]=useState<State>(()=>Core.decode(null)),[message,setMessage]=useState("");
 useEffect(()=>{
  const refresh=()=>{try{setState(Core.decode(localStorage.getItem(Core.KEY)))}catch{setState(Core.decode(null))}};
  refresh();window.addEventListener("storage",refresh);return()=>window.removeEventListener("storage",refresh);
 },[]);
 function enable(){
  const next={version:1 as const,enabled:true,earned:[]};
  try{localStorage.setItem(Core.KEY,JSON.stringify(next));setState(next);setMessage("Bot-match trophies enabled on this device.")}
  catch{setMessage("This browser could not enable local trophies.")}
 }
 function clear(){
  try{localStorage.removeItem(Core.KEY);setState(Core.decode(null));setMessage("Local trophies cleared and disabled.")}
  catch{setMessage("Could not clear local trophies. Check browser storage settings.")}
 }
 return <section className="hq-panel hq-guest" id="hq-local-trophies" aria-label="Bot match trophies">
  <div className="hq-label">COLLECTION / LOCAL PLAY</div><h3>Bot match trophies.</h3>
  <p>Optional one-time trophies for real moves and completed bot matches on this device. They never affect account XP or rankings. Academy drills do not count; no past rounds are scanned. A learned move stays earned even after Undo.</p>
  {!state.enabled?<button className="hq-secondary" type="button" onClick={enable}>Enable local trophies</button>:<>
   <strong>{state.earned.length} / {Core.TROPHIES.length} collected</strong>
   <ul className={styles.grid}>{Core.TROPHIES.map(t=><li key={t.id} data-earned={state.earned.includes(t.id)}><span aria-hidden="true">{state.earned.includes(t.id)?"★":"◇"}</span><strong>{t.name}</strong><small>{state.earned.includes(t.id)?"Earned":t.description}</small></li>)}</ul>
   <div className="hq-actions"><Link href="/play#solo-table" className="hq-secondary">Play a bot match →</Link><button type="button" className="learn-button" onClick={clear}>Clear and disable local trophies</button></div>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
