"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {ProfileEditor,ProfileLoading} from "./profile-hq-controls";
import DeviceNickname from "./device-nickname";
import type {DeckTheme} from "./card-view";

const validDecks:DeckTheme[]=["refined","characters","original"];
type Profile={kind:"guest";name:string;deck:DeckTheme;expiresAt:string};
type Result={enabled:boolean;privacyUrl?:string|null;profile:Profile|null};
type Action={action:"create"|"delete"}|{action:"preferences";name:string;deck:DeckTheme};
async function request(action?:Action):Promise<Result>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
 const response=await fetch("/api/player",{method:action?"POST":"GET",credentials:"same-origin",cache:"no-store",signal:controller.signal,
  ...(action?{headers:{"Content-Type":"application/json"},body:JSON.stringify(action)}:{})});
 if(!response.ok)throw Error("profile_unavailable");
 const data=await response.json();
 if(typeof data.enabled!=="boolean"||(data.profile!==null&&
  (data.profile?.kind!=="guest"||typeof data.profile.name!=="string"||!validDecks.includes(data.profile.deck)||!Number.isFinite(Date.parse(data.profile.expiresAt)))))
  throw Error("invalid_profile");
 return data;
 }finally{clearTimeout(timer)}
}
export default function PlayerProfile(){
 const router=useRouter();
 const [data,setData]=useState<Result|null>(null);
 const [name,setName]=useState("");
 const [editing,setEditing]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [confirm,setConfirm]=useState(false);
 const [saved,setSaved]=useState(false);
 const lock=useRef(false);
 async function update(action?:Action){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");setSaved(false);
  try{
   const next=await request(action);setData(next);setConfirm(false);
   if(next.profile){setName(next.profile.name);}
   if(action?.action==="preferences"){setSaved(true);setEditing(false)}
   if(action?.action==="create"&&next.profile)setEditing(true);
   if(!next.profile)setEditing(false);
  }catch{setError("Could not update your profile. You can still play without one.");}
  finally{lock.current=false;setBusy(false);}
 }
 useEffect(()=>{void update();},[]);
 function usePreferences(){
  if(!data?.profile)return;
  try{
   localStorage.setItem("stack-next-display-name",data.profile.name);
   localStorage.setItem("stack-next-deck-theme-v1","refined");
  }catch{/* Storage is optional; the lobby accepts a nickname directly. */}
  router.push("/play");
 }
 return <section className="hq-panel hq-guest" aria-label="Guest profile">
  <div className="hq-panel-top"><div><div className="hq-label">LOCAL / GUEST PASS</div><h2>Keep it casual.</h2></div><span className="hq-status hq-local-status">This browser only</span></div>
  {!data&&!error?<ProfileLoading label="Loading guest pass…"/>:busy?<p role="status">Updating your profile…</p>:null}
  {error&&<p role="alert">{error} <button type="button" className="learn-button" disabled={busy} onClick={()=>void update()}>Retry</button></p>}
  {data&&!data.enabled&&!data.profile&&<p>Guest profiles are not available yet. You can still play for free.</p>}
  {!data?.profile&&((data&&!data.enabled)||(!data&&error))&&<DeviceNickname/>}
  {data?.enabled&&!data.profile&&<>
   <p>Create an optional profile for this browser. No email or password. It expires after 90 days; clearing cookies can remove access.</p>
   
   {data.privacyUrl&&<p><a href={data.privacyUrl}>Privacy notice</a></p>}
   <button className="hq-secondary" disabled={busy} onClick={()=>void update({action:"create"})}>Create guest profile</button>
  </>}
  {data?.profile&&<>
   {!data.enabled&&<p role="status">Profile editing is temporarily unavailable. You can still delete your profile.</p>}
   {data.privacyUrl&&<p><a href={data.privacyUrl}>Privacy notice</a></p>}
   <p>Guest profile · Expires {new Date(data.profile.expiresAt).toLocaleDateString()}</p>
   <div className="hq-identity-name"><span className="hq-monogram hq-guest-monogram" aria-hidden="true">{Array.from(data.profile.name.trim()||"P")[0].toUpperCase()}</span><div><strong>{data.profile.name||"Player"}</strong><small>Saved on this browser</small></div></div>
   {editing?<ProfileEditor label="Nickname" name={name} onName={value=>{setName(value);setSaved(false)}} busy={busy} enabled={data.enabled} saveLabel="Save profile" onSave={()=>void update({action:"preferences",name,deck:"refined"})} onCancel={()=>{setName(data.profile!.name);setEditing(false)}}/>:<button type="button" className="hq-secondary" disabled={busy||!data.enabled} onClick={()=>setEditing(true)}>Edit guest profile</button>}
   {saved&&<p className="hq-feedback" role="status">Profile saved.</p>}
   <button className="hq-secondary" type="button" disabled={busy} onClick={usePreferences}>Play with saved preferences →</button>
   {confirm?<div><p>Delete your guest profile? Local game saves and settings are separate.</p>
    <button type="button" className="secondary-button profile-danger" disabled={busy} onClick={()=>void update({action:"delete"})}>Delete profile permanently</button>
    <button type="button" className="learn-button" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button></div>:
    <button className="learn-button profile-danger" type="button" disabled={busy} onClick={()=>setConfirm(true)}>Delete profile</button>}
  </>}
  <p><Link href="/play">Continue without a profile →</Link></p>
 </section>;
}
