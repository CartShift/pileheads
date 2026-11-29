"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import type {DeckTheme} from "./card-view";
import SavedRoundHistory from "./saved-round-history";
import PlayerProgression from "./player-progression";
type Profile={kind:"account";name:string;deck:DeckTheme;expiresAt:string};
type Result={enabled:boolean;privacyUrl?:string|null;profile:Profile|null};
type Action={action:"login"|"logout"|"import_guest"}|{action:"delete";confirm:true}|{action:"preferences";name:string;deck:DeckTheme};
const decks:{id:DeckTheme;label:string}[]=[{id:"refined",label:"Illustrated"},{id:"characters",label:"Characters"},{id:"original",label:"Original"}];
async function request(action?:Action){
 const res=await fetch("/api/account",{method:action?"POST":"GET",credentials:"same-origin",cache:"no-store",...(action?{headers:{"Content-Type":"application/json"},body:JSON.stringify(action)}:{})});
 if(!res.ok)throw Error("account unavailable");
 return res.json();
}
function validated(value:Result):Result{
 if(typeof value?.enabled!=="boolean"||(value.profile!==null&&(value.profile?.kind!=="account"||typeof value.profile.name!=="string"||!decks.some(d=>d.id===value.profile?.deck)||!Number.isFinite(Date.parse(value.profile.expiresAt)))))throw Error("invalid account");
 return value;
}
export default function AccountPanel(){
 const router=useRouter(),lock=useRef(false);
 const [data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[name,setName]=useState(""),[deck,setDeck]=useState<DeckTheme>("refined"),[confirm,setConfirm]=useState(false),[saved,setSaved]=useState(false),[editing,setEditing]=useState(false);
 async function update(action?:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setSaved(false);
  try{
   const response=await request(action);
   if(action?.action==="login"){
    const url=new URL(response.url);
    if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw Error("invalid sign-in destination");
    window.location.assign(url.href);return;
   }
   const next=validated(response);setData(next);setConfirm(false);
   if(next.profile){setName(next.profile.name);setDeck(next.profile.deck);}
   if(action?.action==="preferences"||action?.action==="import_guest"){setSaved(true);setEditing(false)}
   if(!next.profile)setEditing(false);
  }catch{setError(action?.action==="import_guest"?"No active guest profile could be imported.":"Account unavailable. You can still play for free.")}
  finally{lock.current=false;setBusy(false);}
 }
 useEffect(()=>{
  void update().then(()=>{
   const login=new URLSearchParams(window.location.search).get("login");
   if(login==="failed"||login==="unavailable")setError("Sign-in was not completed. You can try again.");
  });
 },[]);
 function play(){
  if(!data?.profile)return;
  try{localStorage.setItem("stack-next-display-name",data.profile.name);localStorage.setItem("stack-next-deck-theme-v1",data.profile.deck);router.push("/play");}
  catch{setError("This browser could not save your game settings.")}
 }

 return <section className="hq-account" aria-label="Persistent account">
  <div className="hq-hero">
   <div className="hq-hero-copy">
    <div className="hq-stamp">{data?.profile?"MEMBER / SIGNED IN":data?"PLAY YOUR WAY":"PLAYER CLUB"}</div>
    <h2>{data?.profile?<>Hey, <span>{data.profile.name||"Player"}.</span></>:<>Make it <span>your game.</span></>}</h2>
    <p>{data?.profile?"Your table, your progress, your next great round.":"One account. Every device. Your next great round starts here."}</p>
    {data?.profile?<button className="hq-primary" disabled={busy} onClick={play}>Play with account preferences <span aria-hidden="true">→</span></button>:data?.enabled?<><button className="hq-primary hq-google" disabled={busy} onClick={()=>void update({action:"login"})}><span className="hq-google-mark" aria-hidden="true">G</span>Continue with Google</button><Link className="hq-play-guest" href="/play">Play without signing in →</Link></>:<Link className="hq-primary" href="/play">Play now →</Link>}
    {!data?.profile&&<small>Always free to play. No account required.</small>}
   </div>
   <div className="hq-hero-art" aria-hidden="true"><div className="hq-art-card hq-art-back"/><div className="hq-art-card hq-art-front"><span>10</span><img src="/stack-media/universe/character-ten-victory.webp" alt=""/><span>10</span></div><div className="hq-art-label">GOOD GAME.</div></div>
  </div>
  <div className="hq-notices">
  {busy&&<p role="status">{data?"Updating your account…":"Connecting to your account…"}</p>}
  {error&&<p role="alert">{error} <button type="button" className="learn-button" disabled={busy} onClick={()=>void update()}>Retry</button></p>}
  {data&&!data.enabled&&!data.profile&&<p role="status">Sign-in is not available yet. Account preferences, saved rounds and optional XP will be available when enabled. You can still play for free.</p>}
  </div>
  {data?.profile&&<>
   <div className="hq-dashboard">
    <section className="hq-panel hq-identity" aria-label="Account preferences">
     <div className="hq-panel-top"><div><div className="hq-label">01 / IDENTITY</div><h3>Your player card</h3></div><span className="hq-status">Account</span></div>
     <div className="hq-identity-name"><span className="hq-monogram" aria-hidden="true">{Array.from(data.profile.name.trim()||"P")[0].toUpperCase()}</span><div><strong>{data.profile.name||"Player"}</strong><small>Synced across devices</small></div></div>
     {!editing?<button type="button" className="hq-secondary" disabled={busy||!data.enabled} onClick={()=>setEditing(true)}>Edit profile</button>:<form className="hq-edit" onSubmit={e=>{e.preventDefault();void update({action:"preferences",name,deck});}}>
      <label>Account nickname <input maxLength={24} required value={name} disabled={busy||!data.enabled} onChange={e=>{setName(e.target.value);setSaved(false);}}/></label>
      <label>Account deck <select value={deck} disabled={busy||!data.enabled} onChange={e=>{setDeck(e.target.value as DeckTheme);setSaved(false);}}>{decks.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
      <div className="hq-actions"><button className="hq-primary" disabled={busy||!data.enabled||!name.trim()} type="submit">Save account preferences</button><button type="button" className="hq-secondary" disabled={busy} onClick={()=>{setName(data.profile!.name);setDeck(data.profile!.deck);setEditing(false)}}>Cancel editing</button></div>
     </form>}
     {saved&&<p className="hq-feedback" role="status">Account preferences saved.</p>}
     <details className="hq-disclosure"><summary>More profile options</summary><button className="hq-secondary" disabled={busy||!data.enabled} onClick={()=>void update({action:"import_guest"})}>Copy guest preferences to account</button></details>
    </section>
    <PlayerProgression/>
    <SavedRoundHistory/>
   </div>
   <section className="hq-panel hq-settings" aria-label="Account settings">
    <div><div className="hq-label">ACCOUNT / CONTROL</div><h3>Your account, your rules.</h3><p>Manage your session or permanently remove your account data.</p></div>
    <div className="hq-actions"><button className="hq-secondary" disabled={busy} onClick={()=>void update({action:"logout"})}>Sign out</button>
    {confirm?<div className="hq-confirm"><p>Delete your account, saved personal history, progression and every signed-in session? Your local games and guest profile are separate.</p><button className="hq-danger" disabled={busy} onClick={()=>void update({action:"delete",confirm:true})}>Delete account permanently</button><button className="hq-secondary" disabled={busy} onClick={()=>setConfirm(false)}>Cancel account deletion</button></div>:<button className="hq-danger" disabled={busy} onClick={()=>setConfirm(true)}>Delete account</button>}</div>
   </section>
  </>}
  {data?.privacyUrl&&<p className="hq-privacy"><a href={data.privacyUrl}>Privacy notice</a> · Your information stays under your control.</p>}
 </section>;
}
