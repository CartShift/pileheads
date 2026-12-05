"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import FriendshipRivalry from "./friendship-rivalry";
import ChallengeNotifications from "./challenge-notifications";
import {friendInvite,inviteLink} from "../lib/friend-invite-client";
import {extendedRequest,type Rival} from "../lib/extended-rivalry-client";
type Friend={id:string;name:string;connectedAt:string};
type Action={action:"friend-list";after?:string}|{action:"friend-invite-stats"|"friend-revoke-stats"}|{action:"friend-accept-stats";code:string}|{action:"friend-remove";id:string};
const TERMS="Future private, all-human games you join signed in count toward your shared score. Removing the friendship, blocking or deleting an account deletes the shared record.";
export default function FriendsHub({pending,onClear}:{pending:string|null;onClear:()=>void}){
 const [friends,setFriends]=useState<Friend[]|null>(null),[next,setNext]=useState<string|null>(null),[scores,setScores]=useState<Rival[]>([]),[add,setAdd]=useState(false),[invite,setInvite]=useState(""),[showLink,setShowLink]=useState(false),[paste,setPaste]=useState(""),[rival,setRival]=useState<string|null>(null),[remove,setRemove]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const lock=useRef(false),active=useRef(false),abort=useRef<AbortController|null>(null),root=useRef<HTMLElement|null>(null),lastLoad=useRef(0),invitePanel=useRef<HTMLDivElement|null>(null);
 async function api(action:Action,signal:AbortSignal){
  const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(action),signal});
  const data=await res.json();if(!res.ok||data?.ok!==true)throw Error(action.action==="friend-accept-stats"?"This invitation may have expired or already been used. Ask your friend for a new link.":"Couldn't complete that action. Please try again.");return data;
 }
 async function request(action:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  const c=new AbortController();abort.current=c;const timer=setTimeout(()=>c.abort(),10000);
  async function load(after?:string){
   lastLoad.current=Date.now();
   const data=await api({action:"friend-list",...(after?{after}:{})},c.signal);
   if(!Array.isArray(data.friends)||data.friends.length>50||!data.friends.every((f:Friend)=>typeof f.id==="string"&&typeof f.name==="string"&&f.name.length<=24))throw Error("Couldn't load friends.");
   if(active.current&&abort.current===c){setFriends(old=>after?[...(old??[]),...data.friends.filter((f:Friend)=>!old?.some(x=>x.id===f.id))]:data.friends);setNext(typeof data.next==="string"?data.next:null)}
   if(!after){setScores([]);if(data.friends.length){try{const reply=await extendedRequest("list",{},c.signal);if(active.current&&abort.current===c)setScores(reply.rivals??[])}catch{/* Optional scores never block the friend list. */}}}
  }
  try{
   if(action.action==="friend-list"){await load(action.after);return}
   const data=await api(action,c.signal);if(!active.current||abort.current!==c)return;
   if(action.action==="friend-invite-stats"){if(typeof data.code!=="string"||!friendInvite(data.code))throw Error("Invalid invitation.");setInvite(inviteLink(data.code));setMessage("Your private invitation is ready.")}
   else if(action.action==="friend-revoke-stats"){setInvite("");setMessage("Invitation revoked.")}
   else if(action.action==="friend-accept-stats"||action.action==="friend-remove"){setRival(null);setRemove(null);if(action.action==="friend-accept-stats"){onClear();setPaste("");setAdd(false);setMessage("Friend added. Let the rivalry begin!")}else{setFriends(old=>old?.filter(f=>f.id!==action.id)??null);setMessage("Friend removed.")}await load();}
  }catch(e){if(active.current&&abort.current===c)setError(e instanceof Error&&e.name!=="AbortError"?e.message:"Request interrupted. Refresh before trying again.")}
  finally{clearTimeout(timer);if(abort.current===c){abort.current=null;lock.current=false;if(active.current)setBusy(false)}}
 }
 useEffect(()=>{active.current=true;void request({action:"friend-list"});return()=>{active.current=false;abort.current?.abort();abort.current=null;lock.current=false}},[]);
 useEffect(()=>{if(pending){setAdd(false);root.current?.scrollIntoView({block:"start"});}},[pending]);
 useEffect(()=>{if(add)invitePanel.current?.focus({preventScroll:true})},[add]);
 useEffect(()=>{const refresh=()=>{if(!document.hidden&&!add&&!pending&&Date.now()-lastLoad.current>15000)void request({action:"friend-list"})};window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh)},[add,pending]);
 async function share(){
  if(!invite)return;
  try{if(navigator.share){await navigator.share({title:"PILEHEADS",text:"Join my crew. Let's play!",url:invite});setMessage("Invitation shared.");return}
   await navigator.clipboard.writeText(invite);setMessage("Invite link copied.");
  }catch(e){if(e instanceof Error&&e.name==="AbortError")return;setShowLink(true);setMessage("Copy the invitation link below to share it.")}
 }
 const token=friendInvite(paste);
 const sorted=[...(friends??[])].sort((a,b)=>a.name.localeCompare(b.name));
 return <section ref={root} id="hq-friends" tabIndex={-1} className="hq-panel hq-history hq-friends" aria-label="Friends">
  <div className="hq-panel-top"><div><div className="hq-label">04 / YOUR CREW</div><h3>Friends &amp; rivals</h3>{friends&&<p className="crew-count">{friends.length}{next?"+":""} {friends.length===1&&!next?"friend":"friends"}</p>}</div><button type="button" className="hq-primary" aria-expanded={add} aria-controls={add?"crew-invite-panel":undefined} disabled={busy} onClick={()=>setAdd(v=>!v)}>{add?"Close":"＋ Add friend"}</button></div>
  {friends!==null&&<ChallengeNotifications showEnable={friends.length>0}/>}
  {pending&&<div className="crew-invite"><h4>You've been invited!</h4><p>{TERMS}</p><p><Link href="/privacy">Privacy details</Link></p><button className="hq-primary" type="button" disabled={busy} onClick={()=>void request({action:"friend-accept-stats",code:pending})}>Accept friend &amp; share stats</button><button type="button" className="hq-secondary" disabled={busy} onClick={onClear}>Decline</button></div>}
  {add&&<div ref={invitePanel} tabIndex={-1} id="crew-invite-panel" className="crew-invite"><h4>Bring a friend to the table.</h4><p>{TERMS} <Link href="/privacy">Details</Link>.</p>
    {!invite?<button type="button" className="hq-primary" disabled={busy} onClick={()=>void request({action:"friend-invite-stats"})}>Create invite link</button>:<>
     <button type="button" className="hq-primary" onClick={()=>void share()}>Share invite link</button>
     <button type="button" className="hq-secondary" onClick={async()=>{try{await navigator.clipboard.writeText(invite);setMessage("Invite link copied.")}catch{setShowLink(true);setMessage("Select the link below to copy it.")}}}>Copy link</button>
     <details className="hq-disclosure" open={showLink} onToggle={e=>setShowLink(e.currentTarget.open)}><summary>Link details</summary><label>Private invitation link<input readOnly value={invite} onFocus={e=>e.target.select()}/></label><p>Single-use link · expires in 24 hours.</p><button className="hq-secondary" type="button" disabled={busy} onClick={()=>void request({action:"friend-revoke-stats"})}>Revoke invitation</button></details>
    </>}
    <details className="hq-disclosure"><summary>Have an invite link or code?</summary><form className="hq-edit" onSubmit={e=>{e.preventDefault();if(token)void request({action:"friend-accept-stats",code:token})}}><label>Friend's invite link or code<input value={paste} onChange={e=>setPaste(e.target.value)} maxLength={512} autoComplete="off" spellCheck={false}/></label><button className="hq-primary" disabled={busy||!token}>Accept friend &amp; share stats</button></form></details>
  </div>}
  {busy&&friends!==null&&<p role="status">Updating your crew…</p>}
  {friends===null&&!error?<p role="status">Loading your crew…</p>:friends?.length===0?<div className="crew-empty"><span aria-hidden="true">♠ ♣</span><strong>Good friends. Bad moves.</strong><p>Invite your first rival and start keeping score.</p></div>:null}
  {friends&&friends.length>0&&<ul className="crew-list">{sorted.map(f=>{const score=scores.find(r=>r.id===f.id);return <li key={f.id}>
    <div className="crew-row"><span className="crew-avatar" aria-hidden="true">{Array.from(f.name.trim()||"?")[0].toUpperCase()}</span><div className="crew-person"><strong>{f.name}</strong>{score&&<small>{score.stats.games?`${score.stats.higher}–${score.stats.games-score.stats.higher} · ${score.stats.games} rounds`:"New rivalry"}</small>}</div>{score&&<Link className="hq-secondary crew-play" href={"/play#rival="+encodeURIComponent(f.id)}>Play<span className="crew-sr"> with {f.name}</span></Link>}<button type="button" className="hq-secondary" aria-expanded={rival===f.id} onClick={()=>setRival(rival===f.id?null:f.id)}>{rival===f.id?"Close":"Stats"}<span className="crew-sr"> for {f.name}</span></button></div>
    {rival===f.id&&<><FriendshipRivalry key={f.id} friend={f}/>{remove===f.id?<div><p>Remove this friend and delete the shared rivalry record for both players?</p><button className="hq-danger" disabled={busy} onClick={()=>void request({action:"friend-remove",id:f.id})}>Confirm remove friend</button><button className="hq-secondary" onClick={()=>setRemove(null)}>Cancel</button></div>:<button type="button" className="learn-button" disabled={busy} onClick={()=>setRemove(f.id)}>Remove {f.name}</button>}</>}
  </li>})}</ul>}
  {next&&<button type="button" className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-list",after:next})}>More friends</button>}
  {friends!==null&&<button type="button" className="learn-button crew-refresh" disabled={busy} onClick={()=>void request({action:"friend-list"})}>Refresh friends</button>}
  {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error} <button type="button" className="learn-button" disabled={busy} onClick={()=>void request({action:"friend-list"})}>Refresh</button></p>}
 </section>
}
