"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import CrewChallenge from "./crew-challenge";
import PlayerRivalry from "./player-rivalry";
import FriendshipRivalry from "./friendship-rivalry";
type Friend={id:string;name:string;connectedAt:string};
type Action={action:"friend-list";after?:string}|{action:"friend-invite"|"friend-revoke"|"friend-invite-stats"|"friend-revoke-stats"}|{action:"friend-accept"|"friend-accept-stats";code:string}|{action:"friend-remove";id:string};
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
export default function PlayerFriends({rivalriesAvailable=false,rivalriesEnabled=false,extendedAvailable=false,extendedEnabled=false,automaticRivalries=false}:{rivalriesAvailable?:boolean;rivalriesEnabled?:boolean;extendedAvailable?:boolean;extendedEnabled?:boolean;automaticRivalries?:boolean}={}){
 const [friends,setFriends]=useState<Friend[]|null>(null),[next,setNext]=useState<string|null>(null),[code,setCode]=useState(""),[invite,setInvite]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [rival,setRival]=useState<string|null>(null),[remove,setRemove]=useState<string|null>(null);
 const lock=useRef(false),active=useRef(false),abort=useRef<AbortController|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;abort.current?.abort()}},[]);
 async function request(action:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  const c=new AbortController();abort.current=c;const timer=setTimeout(()=>c.abort(),10000);
  try{
   const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(action),signal:c.signal});const data=await res.json();
   if(!res.ok||data.ok!==true)throw Error("Could not confirm the action. The code may be expired or already used.");
   if(!active.current)return;
   if(action.action==="friend-invite"||action.action==="friend-invite-stats"){if(!TOKEN.test(data.code||""))throw Error("Invalid invite.");setInvite(data.code);setMessage("Share privately. This code expires in 24 hours and works once.")}
   else if(action.action==="friend-revoke"||action.action==="friend-revoke-stats"){setInvite("");setMessage("Invite revoked.")}
   else if(action.action==="friend-list"){setRival(null);if(!Array.isArray(data.friends)||data.friends.length>50||!data.friends.every((f:Friend)=>typeof f.id==="string"&&typeof f.name==="string"&&f.name.length<=24))throw Error("Invalid friend list.");setFriends(data.friends);setNext(typeof data.next==="string"?data.next:null)}
   else {setRival(null);setRemove(null);setFriends(null);setNext(null);const connected=action.action==="friend-accept"||action.action==="friend-accept-stats";if(connected)setCode("");setMessage(connected?"Friend connected. Refresh your list.":"Friend removed.")}
  }catch(e){if(active.current)setError(e instanceof Error&&e.name!=="AbortError"?e.message:"Request interrupted.")}
  finally{clearTimeout(timer);lock.current=false;if(active.current)setBusy(false)}
 }
 return <section id="hq-friends" tabIndex={-1} className="hq-panel hq-history" aria-label="Friends"><div className="hq-label">04 / PRIVATE CONNECTIONS</div><h3>Your table crew.</h3><p>Connect with people you know. No public directory, chat, or presence tracking. Both players choose to connect by creating and redeeming a private code.</p>
 {automaticRivalries&&<p><strong>Friends are rivals.</strong> By creating or accepting a friend code, you agree to share future results from completed official all-human private rooms you join while signed in. Your shared score stays until either of you removes the friendship, blocks the other, or deletes their account. No separate save or rivalry approval is needed. Signing out does not unlink an already joined seat. <Link href="/privacy">Privacy details</Link>.</p>}
 <div className="hq-actions"><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:automaticRivalries?"friend-invite-stats":"friend-invite"})}>{automaticRivalries?"Create friend code & share stats":"Create friend code"}</button><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:automaticRivalries?"friend-revoke-stats":"friend-revoke"})}>Revoke code</button></div>
 {invite&&<div className="hq-edit"><label>Private friend code<input readOnly value={invite} onFocus={e=>e.target.select()}/></label><button className="hq-secondary" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(invite);setMessage("Code copied. Share privately.")}catch{setMessage("Select the code above to copy it manually.")}}}>Copy friend code</button></div>}
 <form className="hq-edit" onSubmit={e=>{e.preventDefault();if(TOKEN.test(code.trim()))void request({action:automaticRivalries?"friend-accept-stats":"friend-accept",code:code.trim()})}}><label>Enter a friend's code<input value={code} onChange={e=>setCode(e.target.value)} maxLength={43} autoComplete="off"/></label><button className="hq-primary" disabled={busy||!TOKEN.test(code.trim())}>{automaticRivalries?"Connect friend & share stats":"Connect friend"}</button></form>
 <button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-list"})}>Load friends</button>
 {friends!==null&&(friends.length?<ul>{friends.map(f=><li key={f.id}>{f.name} <button type="button" className="learn-button" disabled={busy} onClick={()=>automaticRivalries?setRemove(f.id):void request({action:"friend-remove",id:f.id})}>Remove {f.name}</button>{remove===f.id&&<div><p>Remove this friend and delete the shared rivalry record for both players?</p><button className="hq-secondary" type="button" disabled={busy} onClick={()=>void request({action:"friend-remove",id:f.id})}>Confirm remove friend</button><button type="button" className="hq-secondary" onClick={()=>setRemove(null)}>Cancel</button></div>}{rivalriesAvailable&&<><button type="button" className="hq-secondary" aria-expanded={rival===f.id} disabled={busy} onClick={()=>setRival(rival===f.id?null:f.id)}>{rival===f.id?"Close rivalry":"Rivalry"} with {f.name}</button>{rival===f.id&&(automaticRivalries?<FriendshipRivalry key={f.id} friend={f}/>:<PlayerRivalry key={f.id} friend={f} enabled={rivalriesEnabled} extendedAvailable={extendedAvailable} extendedEnabled={extendedEnabled}/>)}</>}</li>)}</ul>:<p>No connections on this page.</p>)}
 {next&&<button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"friend-list",after:next})}>Next friends</button>}
 <p><Link href="/play#private-table">Create a private room and share its invitation →</Link></p><CrewChallenge/>
 {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
