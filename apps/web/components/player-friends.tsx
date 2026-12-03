"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import CrewChallenge from "./crew-challenge";
import PlayerRivalry from "./player-rivalry";
type Friend={id:string;name:string;connectedAt:string};
type Action={action:"friend-list";after?:string}|{action:"friend-invite"|"friend-revoke"}|{action:"friend-accept";code:string}|{action:"friend-remove";id:string};
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
export default function PlayerFriends({rivalriesAvailable=false,rivalriesEnabled=false,extendedAvailable=false,extendedEnabled=false}:{rivalriesAvailable?:boolean;rivalriesEnabled?:boolean;extendedAvailable?:boolean;extendedEnabled?:boolean}={}){
 const [friends,setFriends]=useState<Friend[]|null>(null),[next,setNext]=useState<string|null>(null),[code,setCode]=useState(""),[invite,setInvite]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [rival,setRival]=useState<string|null>(null);
 const lock=useRef(false),active=useRef(false),abort=useRef<AbortController|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;abort.current?.abort()}},[]);
 async function request(action:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  const c=new AbortController();abort.current=c;const timer=setTimeout(()=>c.abort(),10000);
  try{
   const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(action),signal:c.signal});const data=await res.json();
   if(!res.ok||data.ok!==true)throw Error("Could not confirm the action. The code may be expired or already used.");
   if(!active.current)return;
   if(action.action==="friend-invite"){if(!TOKEN.test(data.code||""))throw Error("Invalid invite.");setInvite(data.code);setMessage("Share privately. This code expires in 24 hours and works once.")}
   else if(action.action==="friend-revoke"){setInvite("");setMessage("Invite revoked.")}
   else if(action.action==="friend-list"){setRival(null);if(!Array.isArray(data.friends)||data.friends.length>50||!data.friends.every((f:Friend)=>typeof f.id==="string"&&typeof f.name==="string"&&f.name.length<=24))throw Error("Invalid friend list.");setFriends(data.friends);setNext(typeof data.next==="string"?data.next:null)}
   else {setRival(null);setFriends(null);setNext(null);if(action.action==="friend-accept")setCode("");setMessage(action.action==="friend-accept"?"Friend connected. Refresh your list.":"Friend removed.")}
  }catch(e){if(active.current)setError(e instanceof Error&&e.name!=="AbortError"?e.message:"Request interrupted.")}
  finally{clearTimeout(timer);lock.current=false;if(active.current)setBusy(false)}
 }
 return <section className="hq-panel hq-history" aria-label="Friends"><div className="hq-label">04 / PRIVATE CONNECTIONS</div><h3>Your table crew.</h3><p>Connect with people you know. No public directory, chat, or presence tracking. Both players choose to connect by creating and redeeming a private code.</p>
 <div className="hq-actions"><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-invite"})}>Create friend code</button><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-revoke"})}>Revoke code</button></div>
 {invite&&<div className="hq-edit"><label>Private friend code<input readOnly value={invite} onFocus={e=>e.target.select()}/></label><button className="hq-secondary" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(invite);setMessage("Code copied. Share privately.")}catch{setMessage("Select the code above to copy it manually.")}}}>Copy friend code</button></div>}
 <form className="hq-edit" onSubmit={e=>{e.preventDefault();if(TOKEN.test(code.trim()))void request({action:"friend-accept",code:code.trim()})}}><label>Enter a friend's code<input value={code} onChange={e=>setCode(e.target.value)} maxLength={43} autoComplete="off"/></label><button className="hq-primary" disabled={busy||!TOKEN.test(code.trim())}>Connect friend</button></form>
 <button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-list"})}>Load friends</button>
 {friends!==null&&(friends.length?<ul>{friends.map(f=><li key={f.id}>{f.name} <button type="button" className="learn-button" disabled={busy} onClick={()=>void request({action:"friend-remove",id:f.id})}>Remove {f.name}</button>{rivalriesAvailable&&<><button type="button" className="hq-secondary" aria-expanded={rival===f.id} disabled={busy} onClick={()=>setRival(rival===f.id?null:f.id)}>{rival===f.id?"Close rivalry":"Rivalry"} with {f.name}</button>{rival===f.id&&<PlayerRivalry key={f.id} friend={f} enabled={rivalriesEnabled} extendedAvailable={extendedAvailable} extendedEnabled={extendedEnabled}/>}</>}</li>)}</ul>:<p>No connections on this page.</p>)}
 {next&&<button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-list",after:next})}>Next friends</button>}
 <p><Link href="/play#private-table">Create a private room and share its invitation →</Link></p><CrewChallenge/>
 {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
