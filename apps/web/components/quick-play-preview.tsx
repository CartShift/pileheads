"use client";
import {useEffect,useRef,useState} from "react";
import Link from "./scene-link";
import {sessionKey,backendOrigin} from "../lib/room";
import QuickPlaySafety from "./quick-play-safety";
type Status={state:"idle"|"waiting"|"offered"|"ready"|"assigned"|"expired";ticket?:string;offer?:string;expiresAt?:string;ownReady?:boolean;rivalReady?:boolean;canRelease?:boolean;canRecover?:boolean};
type Action={action:"status"|"join"|"recover"}|{action:"accept"|"release";offer:string}|{action:"cancel";ticket:string}|{action:"cancel";offer:string};
type Result={available:boolean;publicAccess?:boolean;authorized?:boolean;status?:Status;serverNow?:number;moderationAvailable?:boolean;seat?:{code:string;seat:number;session:string}};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validStatus(s:Status|undefined):s is Status{
 if(!s||!["idle","waiting","offered","ready","assigned","expired"].includes(s.state))return false;
 if(s.state==="waiting")return UUID.test(s.ticket||"")&&Number.isFinite(Date.parse(s.expiresAt||""));
 if(s.state==="offered"||s.state==="ready")return UUID.test(s.offer||"")&&Number.isFinite(Date.parse(s.expiresAt||""))&&typeof s.ownReady==="boolean"&&typeof s.rivalReady==="boolean";
 if(s.state==="assigned")return UUID.test(s.offer||"")&&typeof s.canRelease==="boolean";
 return true;
}
export default function QuickPlayPreview(){
 const [result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[clock,setClock]=useState(0);
 const lock=useRef(false),mounted=useRef(false),controller=useRef<AbortController|null>(null);
 const failures=useRef(0),retryAt=useRef(0);
 const acceptedOffer=useRef<string|null>(null),autoEntered=useRef<string|null>(null);
 const timeAnchor=useRef({server:0,local:0});
 const currentClock=()=>timeAnchor.current.server+Math.max(0,performance.now()-timeAnchor.current.local);
 async function request(action?:Action){
  if(lock.current||backendOrigin)return;
  lock.current=true;setBusy(true);
  if(action?.action==="accept")acceptedOffer.current=action.offer;
  if(action?.action==="cancel"||action?.action==="release"||action?.action==="join")acceptedOffer.current=null;
  const c=new AbortController();controller.current=c;
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;c.abort()},10000);
  try{
   const res=await fetch("/api/matchmaking",{method:action?"POST":"GET",credentials:"same-origin",cache:"no-store",headers:action?{"Content-Type":"application/json"}:{},body:action?JSON.stringify(action):undefined,signal:c.signal});
   if(!res.ok){
    if(res.status===429)retryAt.current=performance.now()+30000;
    throw Error(res.status===429?"Too many requests. Try again shortly.":"Could not confirm your request. Refresh status before retrying.");
   }
   const data:Result=await res.json();
   if(typeof data.available!=="boolean")throw Error("Invalid queue response.");
   if(action?.action==="recover"){
    const seat=data.seat;
    if(!data.authorized||!seat||!/^[A-HJ-NP-Z2-9]{8}$/.test(seat.code)||!Number.isInteger(seat.seat)||seat.seat<0||seat.seat>1||!/^[A-Za-z0-9_-]{43}$/.test(seat.session))throw Error("Could not recover your seat.");
    if(!mounted.current)return;
    localStorage.setItem(sessionKey(seat.code),seat.session);
    window.location.assign("/play?room="+encodeURIComponent(seat.code));return;
   }
   if(data.available&&data.authorized&&!validStatus(data.status))throw Error("Invalid queue state.");
   failures.current=0;retryAt.current=0;
   if(mounted.current){
    timeAnchor.current={server:typeof data.serverNow==="number"&&Number.isFinite(data.serverNow)?data.serverNow:Date.now(),local:performance.now()};
    // Only a ready check explicitly accepted in this mounted panel can
    // auto-enter. An existing assignment from another device or reload stays manual.
    if(!data.authorized||!data.available||!data.status?.offer||data.status.offer!==acceptedOffer.current)acceptedOffer.current=null;
    setResult(data);setClock(currentClock());setError("");
   }
  }catch(e){if(mounted.current&&(!c.signal.aborted||timedOut)){
   failures.current=Math.min(failures.current+1,5);
   retryAt.current=Math.max(retryAt.current,performance.now()+Math.min(30000,3000*2**(failures.current-1)));
   setError(timedOut?"The request timed out. Refresh status before retrying.":e instanceof Error?e.message:"Connection unavailable.");
  }}
  finally{clearTimeout(timer);if(controller.current===c)controller.current=null;lock.current=false;if(mounted.current)setBusy(false)}
 }
 useEffect(()=>{mounted.current=true;void request();return()=>{mounted.current=false;controller.current?.abort()}},[]);
 const state=result?.status?.state;
 useEffect(()=>{
  if(!result?.authorized||(!["waiting","offered","ready"].includes(state||"")&&!(state==="assigned"&&!result.status?.canRelease)))return;
  // Waiting has a short ready-check window; assigned tables need far less polling.
  // Network failures back off without preventing an explicit status refresh.
  const onVisible=()=>{if(document.visibilityState==="visible"&&performance.now()>=retryAt.current)void request({action:"status"})};
  const t=setInterval(onVisible,state==="assigned"?12000:state==="waiting"?4000:3000);
  document.addEventListener("visibilitychange",onVisible);
  return()=>{clearInterval(t);document.removeEventListener("visibilitychange",onVisible)}
 },[state,result?.authorized,result?.status?.canRelease]);
 useEffect(()=>{if(state!=="waiting"&&state!=="offered"&&state!=="ready")return;const t=setInterval(()=>setClock(currentClock()),1000);return()=>clearInterval(t)},[state]);
 const s=result?.status,seconds=s?.expiresAt?Math.max(0,Math.ceil((Date.parse(s.expiresAt)-clock)/1000)):null;
 // A failed mutation may already have committed. Do not send another mutation
 // from a stale UI until an authoritative GET or status POST succeeds.
 useEffect(()=>{
  if(busy||error||!result?.available||!result.authorized||state!=="assigned"||!s?.offer||s.canRelease||s.canRecover===false||acceptedOffer.current!==s.offer||autoEntered.current===s.offer)return;
  autoEntered.current=s.offer;
  void request({action:"recover"});
 },[busy,error,result?.available,result?.authorized,state,s?.offer,s?.canRelease,s?.canRecover]);
 const mutationDisabled=busy||Boolean(error);
 const queueStep=state==="assigned"?3:state==="offered"||state==="ready"?2:1;
 const phase=backendOrigin||result?.available===false?"closed":!result?"checking":!result.authorized?"sign-in":state||"idle";
 const phaseLabel=error?"Connection interrupted":phase==="closed"?"Queue closed":phase==="checking"?"Checking queue":phase==="sign-in"?"Sign in to play":phase==="waiting"?"Searching for rival":phase==="offered"||phase==="ready"?"Match found":phase==="assigned"?(s?.canRelease?"Match complete":"Table ready"):phase==="expired"?"Search expired":"Ready to search";
 return <section className="mode-card quick-play-panel" data-queue-phase={phase} aria-label="Find an online opponent">
  <div className="quick-play-matchup" aria-hidden="true">
   <div className="quick-play-seat"><span className="quick-play-seat-art quick-play-seat-you"><span>YOU</span></span><strong>YOUR SEAT</strong></div>
   <span className="quick-play-versus">VS</span>
   <div className="quick-play-seat"><span className="quick-play-seat-art quick-play-seat-rival"><span>?</span></span><strong>{phase==="offered"||phase==="ready"||phase==="assigned"?"RIVAL":"OPEN SEAT"}</strong></div>
  </div>
  <div className="quick-play-actions">
  <div className="quick-play-state" role="status"><span aria-hidden="true"/>{phaseLabel}</div>
  {result?.available&&!result.publicAccess&&<div className="eyebrow">INVITE-ONLY PREVIEW</div>}<h2>Quick Play</h2>
  <p className="quick-play-format">Find a real rival in a three-round match. No ranking or substitute bots.</p>
  {result?.available&&result.authorized&&<ol className="quick-play-steps" aria-label="Matchmaking progress">
    {["Find rival","Ready check","Enter table"].map((label,i)=><li key={label} aria-current={queueStep===i+1?"step":undefined} data-done={queueStep>i+1}><span aria-hidden="true">{queueStep>i+1?"✓":i+1}</span>{label}</li>)}
  </ol>}
  {backendOrigin||result?.available===false?<><p>Quick Play is not open yet. You can still play with friends or practice.</p><div className="button-group"><a className="cta" href="#solo-start">Play against a bot</a><a className="learn-button" href="#private-table">Invite friends</a></div></>:!result?<p role="status">{error?"Queue status unavailable.":"Checking availability…"}</p>:!result.authorized?<p>{result.publicAccess?"Sign in with a verified Google account to find a real opponent.":"This preview is limited to invited accounts."} <Link className="cta quick-play-sign-in" href="/profile?next=quick-play">Sign in</Link> · <a href="#solo-start">Play a bot without signing in</a></p>:<>
   {s?.state==="idle"&&<button className="cta" disabled={mutationDisabled} onClick={()=>void request({action:"join"})}>Find opponent</button>}
   {s?.state==="expired"&&<><p>Your ticket or ready check expired. You can try again or play against a bot.</p><button className="cta" disabled={mutationDisabled} onClick={()=>void request({action:"join"})}>Find another opponent</button><a className="learn-button" href="#solo-start">Play against a bot instead</a></>}
   {s?.state==="waiting"&&<><p role="status">Looking for another player…</p>{seconds!==null&&<p role="timer" aria-label="Search time remaining">{seconds}s remaining</p>}<button className="learn-button" disabled={mutationDisabled} onClick={()=>void request({action:"cancel",ticket:s.ticket!})}>Cancel search</button></>}
   {(s?.state==="offered"||s?.state==="ready")&&<><h3>Match found</h3><p role="status">{s.ownReady?"You are ready":"Confirm that you are ready"} · {s.rivalReady?"Opponent ready":"Waiting for opponent"}</p>{seconds!==null&&<p role="timer" aria-label="Ready check time remaining">{seconds}s remaining</p>}{!s.ownReady&&<button className="cta" disabled={mutationDisabled||seconds===0} onClick={()=>void request({action:"accept",offer:s.offer!})}>Accept match</button>}<button className="learn-button" disabled={mutationDisabled} onClick={()=>void request({action:"cancel",offer:s.offer!})}>Decline match</button></>}
   {s?.state==="assigned"&&<><h3>{s.canRelease?"Your match has ended":"Your table is ready"}</h3><p>{s.canRelease?"Review your result or leave to find another rival.":busy?"Opening your table…":"Continue to your reserved seat."}</p>{s.canRecover!==false&&<button className="cta" disabled={mutationDisabled} onClick={()=>void request({action:"recover"})}>Enter table</button>}{s.canRecover===false&&<p>This room has expired. Leave the assignment to search again.</p>}{s.canRelease&&<button className="learn-button" disabled={mutationDisabled} onClick={()=>void request({action:"release",offer:s.offer!})}>Leave completed match</button>}</>}
   {result.moderationAvailable===true&&<QuickPlaySafety key={s?.state==="assigned"?s.offer:"no-assignment"} offer={s?.state==="assigned"?s.offer:undefined} disabled={mutationDisabled}/>}
   {!error&&state==="assigned"&&<button className="learn-button" disabled={busy} onClick={()=>void request({action:"status"})}>Refresh queue status</button>}
  </>}
  {error&&<p role="alert">{error} <button className="learn-button" disabled={busy} onClick={()=>void request()}>Retry connection</button></p>}
  {error&&<div className="button-group"><a className="learn-button" href="#private-table">Play with friends instead</a><a className="learn-button" href="#solo-start">Play against a bot instead</a></div>}
  {(state==="waiting"||state==="offered"||state==="ready")&&<p className="quick-play-format">Cancel or decline before switching modes. If you leave, your ticket expires automatically.</p>}
  </div>
 </section>;
}
