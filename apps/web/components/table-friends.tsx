"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./table-friends.module.css";
type State="available"|"received"|"sent"|"connected";
type Seat={seat:number;state:State};
type Props={code:string;roomToken:string;round:number;players:{seat:number;name:string}[]};
export default function TableFriends({code,roomToken,round,players}:Props){
 const [open,setOpen]=useState(false),[signedIn,setSignedIn]=useState<boolean|null>(null),[seats,setSeats]=useState<Seat[]|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const lock=useRef<AbortController|null>(null),active=useRef(false),lastIncoming=useRef(0),mutation=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;lock.current?.abort();lock.current=null}},[]);
 async function act(action:"status"|"send"|"accept"|"decline"|"cancel",seat?:number,quiet=false){
  if(lock.current){if(action==="status"||mutation.current)return;lock.current.abort();lock.current=null;}
  const c=new AbortController();lock.current=c;mutation.current=action!=="status";const timer=setTimeout(()=>c.abort(),10000);
  if(!quiet){setBusy(true);setError("");setNotice("")}
  async function call(a:string,target?:number){
   const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"friend-room-"+a,code,roomToken,round,...(target===undefined?{}:{seat:target})}),signal:c.signal});
   if(res.status===401){if(active.current&&lock.current===c){setSignedIn(false);setSeats(null)}return null}
   const x=await res.json();if(!res.ok||x?.ok!==true)throw Error();return x;
  }
  try{
   if(action!=="status"){
    if(!await call(action,seat))return;
    if(active.current&&lock.current===c){setNotice(action==="send"?"Friend request sent.":action==="accept"?"Friends now. Let the rivalry begin!":action==="cancel"?"Request canceled.":"Request declined.")}
   }
   const x=await call("status");if(x&&active.current&&lock.current===c){setSignedIn(true);setSeats(x.seats);setError("");const incoming=x.seats.filter((s:Seat)=>s.state==="received").length;if(incoming>lastIncoming.current)setOpen(true);lastIncoming.current=incoming}
  }catch{if(active.current&&lock.current===c&&!quiet)setError("Couldn't confirm the request. Refresh before trying again.")}
  finally{clearTimeout(timer);if(lock.current===c){lock.current=null;mutation.current=false;if(active.current)setBusy(false)}}
 }
 // Only mounted in an eligible terminal view. One initial read and bounded,
 // visible-tab refresh while signed in, including when the panel is closed.
 useEffect(()=>{void act("status",undefined,true)},[]);
 useEffect(()=>{if(signedIn!==true)return;const start=performance.now();const refresh=()=>{if(!document.hidden&&performance.now()-start<=600000)void act("status",undefined,true)};const id=setInterval(()=>{if(performance.now()-start>600000){clearInterval(id);return}refresh()},15000);window.addEventListener("focus",refresh);return()=>{clearInterval(id);window.removeEventListener("focus",refresh)}},[signedIn]);
 const incoming=seats?.filter(s=>s.state==="received").length??0;
 return <section className={styles.wrap} aria-label="Add friends from this table">
  <button type="button" className="secondary-button" aria-expanded={open} onClick={()=>{if(!open)void act("status");setOpen(v=>!v)}}>{open?"Close friend requests":incoming>0?"Friend requests ("+incoming+")":"＋ Add friends"}</button>
  {incoming>0&&!open&&<p role="status">{incoming} incoming {incoming===1?"friend request":"friend requests"}</p>}
  {open&&<div className={styles.panel}>
   <strong>Good game. Next rivalry?</strong>
   <p>Friends keep score in future private human-only games. Remove a friend, block them or delete your account to delete the shared record. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy details</a>.</p>
   {signedIn===null&&!error&&<p role="status">Checking the table…</p>}
   {signedIn===false?<p><a href="/profile" target="_blank" rel="noopener noreferrer">Sign in</a> in another tab, then refresh here.</p>:seats?.length===0?<p>No other eligible players at this table.</p>:null}
   {signedIn!==false&&[...(seats??[])].sort((a,b)=>Number(b.state==="received")-Number(a.state==="received")||a.seat-b.seat).map(s=>{const p=players.find(p=>p.seat===s.seat);if(!p)return null;return <div key={s.seat} className={styles.row} data-incoming={s.state==="received"}><div className={styles.player}><span aria-hidden="true" className={styles.avatar}>{Array.from(p.name.trim()||"?")[0].toUpperCase()}</span><strong>{p.name}</strong></div><div className={styles.actions}>
    {s.state==="connected"?<span>Friends</span>:s.state==="received"?<><button type="button" className="primary-button" disabled={busy} onClick={()=>void act("accept",s.seat)}>Accept {p.name}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>void act("decline",s.seat)}>Decline</button></>:s.state==="sent"?<><span>Request sent</span><button type="button" className="secondary-button" disabled={busy} onClick={()=>void act("cancel",s.seat)}>Cancel</button></>:<button type="button" className="secondary-button" disabled={busy} onClick={()=>void act("send",s.seat)}>Add {p.name}</button>}
   </div></div>})}
   <button type="button" className="learn-button" disabled={busy} onClick={()=>void act("status")}>Refresh requests</button>
   {busy&&<p role="status">Updating…</p>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  </div>}
 </section>
}
