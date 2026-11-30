"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import CrewChallenge from "./crew-challenge";
type Club={id:string;name:string;owner:boolean;members:number};
type Member={id:string;name:string};
type Action={action:"club-list"}|{action:"club-create";name:string}|{action:"club-join";code:string}|{action:"club-invite"|"club-revoke"|"club-leave"|"club-roster";id:string}|{action:"club-delete";id:string;confirm:true}|{action:"club-remove";id:string;member:string};
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
export default function PlayerClubs(){
 const [clubs,setClubs]=useState<Club[]|null>(null),[name,setName]=useState(""),[code,setCode]=useState(""),[invite,setInvite]=useState<{id:string;code:string}|null>(null),[roster,setRoster]=useState<{id:string;members:Member[]}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[confirm,setConfirm]=useState<string|null>(null);
 const lock=useRef(false),active=useRef(false),abort=useRef<AbortController|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;abort.current?.abort()}},[]);
 async function request(action:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  const c=new AbortController();abort.current=c;const timer=setTimeout(()=>c.abort(),10000);
  async function send(a:Action){const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(a),signal:c.signal});const d=await res.json();if(!res.ok||d.ok!==true)throw Error("Could not confirm the action. Refresh your clubs before retrying.");return d;}
  try{
   const data=await send(action);if(!active.current)return;
   if(action.action==="club-invite"){if(!TOKEN.test(data.code||""))throw Error("Invalid invite.");setInvite({id:action.id,code:data.code});setMessage("Share privately. This code works once and expires in 24 hours.");}
   else if(action.action==="club-roster"){if(!Array.isArray(data.members)||data.members.length>19)throw Error("Invalid roster.");setRoster({id:action.id,members:data.members});}
   else {
    if(action.action==="club-revoke")setInvite(null);
    if(action.action==="club-create")setName("");
    if(action.action==="club-join")setCode("");
    if(action.action!=="club-list"){setRoster(null);setConfirm(null);setMessage("Club updated.");}
    const list=action.action==="club-list"?data:await send({action:"club-list"});
    if(!active.current)return;
    if(!Array.isArray(list.clubs)||list.clubs.length>5||!list.clubs.every((x:Club)=>typeof x.id==="string"&&typeof x.name==="string"&&typeof x.owner==="boolean"&&Number.isInteger(x.members)))throw Error("Invalid club list.");
    setClubs(list.clubs);
   }
  }catch(e){if(active.current)setError(e instanceof Error&&e.name!=="AbortError"?e.message:"Request interrupted. Refresh before retrying.")}
  finally{clearTimeout(timer);lock.current=false;if(active.current)setBusy(false)}
 }
 return <section className="hq-panel hq-history" aria-label="Private clubs"><div className="hq-label">05 / PRIVATE CLUBS</div><h3>Keep your crew together.</h3><p>Create a private club or join one by code. Club names and membership persist across devices. Club scores and automatic game invitations are not included yet. Club owners can see member nicknames and remove members.</p>
 <form className="hq-edit" onSubmit={e=>{e.preventDefault();void request({action:"club-create",name:name.normalize("NFC").trim()})}}><label>Club name<input value={name} onChange={e=>setName(e.target.value)} maxLength={32}/></label><button className="hq-primary" disabled={busy||!name.trim()}>Create club</button></form>
 <form className="hq-edit" onSubmit={e=>{e.preventDefault();void request({action:"club-join",code:code.trim()})}}><label>Private club code<input value={code} onChange={e=>setCode(e.target.value)} maxLength={43} autoComplete="off"/></label><button className="hq-secondary" disabled={busy||!TOKEN.test(code.trim())}>Join club</button></form>
 <button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"club-list"})}>Load my clubs</button>
 {clubs?.length===0&&<p>No clubs yet.</p>}
 {clubs?.map(club=><section key={club.id} className="hq-edit"><h4>{club.name}</h4><p>{club.members} members · {club.owner?"Owner":"Member"}</p>{club.owner?<><div className="hq-actions"><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"club-invite",id:club.id})}>Create club code</button><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"club-revoke",id:club.id})}>Revoke code</button><button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"club-roster",id:club.id})}>Manage members</button></div>
 {invite?.id===club.id&&<><label>Single-use club code<input readOnly value={invite.code} onFocus={e=>e.target.select()}/></label><button type="button" className="hq-secondary" onClick={async()=>{try{await navigator.clipboard.writeText(invite.code);setMessage("Code copied. Share privately.")}catch{setMessage("Select the code to copy it manually.")}}}>Copy club code</button></>}
 {roster?.id===club.id&&<ul>{roster.members.map(m=><li key={m.id}>{m.name} <button type="button" className="learn-button" disabled={busy} onClick={()=>void request({action:"club-remove",id:club.id,member:m.id})}>Remove {m.name}</button></li>)}</ul>}
 {confirm===club.id?<div className="hq-confirm"><p>Permanently delete this club and all its memberships?</p><button className="hq-danger" disabled={busy} onClick={()=>void request({action:"club-delete",id:club.id,confirm:true})}>Delete permanently</button><button className="hq-secondary" onClick={()=>setConfirm(null)}>Cancel</button></div>:<button className="hq-danger" disabled={busy} onClick={()=>setConfirm(club.id)}>Delete club</button>}</>:<button className="hq-secondary" disabled={busy} onClick={()=>void request({action:"club-leave",id:club.id})}>Leave club</button>}</section>)}
 <p><Link href="/play#private-table">Play with your friends →</Link></p><CrewChallenge/>{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
