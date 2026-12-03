"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {ProfileEditor,ProfileLoading} from "./profile-hq-controls";
import type {DeckTheme} from "./card-view";
import SavedRoundHistory from "./saved-round-history";
import PlayerProgression from "./player-progression";
import PlayerFriends from "./player-friends";
import FriendsHub from "./friends-hub";
import {readPendingInvite,clearPendingInvite} from "../lib/friend-invite-client";
import PlayerClubs from "./player-clubs";
import OwnerCollection from "./owner-collection";
type Profile={kind:"account";name:string;deck:DeckTheme;expiresAt:string};
type Result={enabled:boolean;admin?:boolean;friendsAvailable?:boolean;rivalriesAvailable?:boolean;rivalriesEnabled?:boolean;extendedRivalriesAvailable?:boolean;extendedRivalriesEnabled?:boolean;friendshipRivalriesEnabled?:boolean;clubsAvailable?:boolean;ownerCollectionAvailable?:boolean;privacyUrl?:string|null;profile:Profile|null};
type Action={action:"login"|"logout"|"import_guest"}|{action:"delete";confirm:true}|{action:"preferences";name:string;deck:DeckTheme};
const validDecks:DeckTheme[]=["refined","characters","original"];
const QUICK_PLAY_RETURN="pileheads.quick-play-return.v1";
const QUICK_PLAY_PATH="/play#online-table";
function wantsQuickPlay(){return new URLSearchParams(window.location.search).get("next")==="quick-play"}
function clearQuickPlayReturn(){try{sessionStorage.removeItem(QUICK_PLAY_RETURN)}catch{}}
function rememberQuickPlayReturn(){try{sessionStorage.setItem(QUICK_PLAY_RETURN,String(Date.now()+15*60*1000))}catch{}}
function hasQuickPlayReturn(){try{const until=Number(sessionStorage.getItem(QUICK_PLAY_RETURN));return Number.isFinite(until)&&until>Date.now()}catch{return false}}
function takeQuickPlayReturn(){const pending=hasQuickPlayReturn();clearQuickPlayReturn();return pending}
function savePlayerName(profile:Profile){try{localStorage.setItem("stack-next-display-name",profile.name);localStorage.setItem("stack-next-deck-theme-v1","refined")}catch{}}
async function request(action?:Action){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const res=await fetch("/api/account",{method:action?"POST":"GET",credentials:"same-origin",cache:"no-store",signal:controller.signal,...(action?{headers:{"Content-Type":"application/json"},body:JSON.stringify(action)}:{})});
  if(!res.ok)throw Error("account unavailable");
  return await res.json();
 }finally{clearTimeout(timer)}
}
function validated(value:Result):Result{
 if(typeof value?.enabled!=="boolean"||(value.profile!==null&&(value.profile?.kind!=="account"||typeof value.profile.name!=="string"||!validDecks.includes(value.profile.deck)||!Number.isFinite(Date.parse(value.profile.expiresAt)))))throw Error("invalid account");
 return value;
}
export default function AccountPanel(){
 const router=useRouter(),lock=useRef(false);
 const [pendingInvite,setPendingInvite]=useState<string|null>(null);
 const [returnToQuickPlay,setReturnToQuickPlay]=useState(false);
 function clearInvite(){clearPendingInvite();setPendingInvite(null)}
 const [data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[name,setName]=useState(""),[confirm,setConfirm]=useState(false),[saved,setSaved]=useState(false),[editing,setEditing]=useState(false);
 async function update(action?:Action){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setSaved(false);
  try{
   const response=await request(action);
   if(action?.action==="login"){
    const url=new URL(response.url);
    if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw Error("invalid sign-in destination");
    if((wantsQuickPlay()||returnToQuickPlay)&&!readPendingInvite())rememberQuickPlayReturn();else clearQuickPlayReturn();
    window.location.assign(url.href);return;
   }
   const next=validated(response);setData(next);setConfirm(false);
   if(next.profile){setName(next.profile.name);}
   if(action?.action==="preferences"||action?.action==="import_guest"){if(next.profile)savePlayerName(next.profile);setSaved(true);setEditing(false)}
   if(!next.profile)setEditing(false);
   if(action?.action==="logout"||action?.action==="delete"){clearInvite();clearQuickPlayReturn()}
   if(!action){
    const login=new URLSearchParams(window.location.search).get("login");
    if(login==="failed"||login==="unavailable")clearQuickPlayReturn();
    else if(next.profile&&takeQuickPlayReturn()&&!readPendingInvite()){
     savePlayerName(next.profile);window.location.replace(QUICK_PLAY_PATH);return;
    }
   }
  }catch{setError(action?.action==="import_guest"?"Could not confirm the guest preference import. Refresh your account before trying again.":action&&action.action!=="login"?"Could not confirm the account change. Refresh your account before trying again.":"Account unavailable. You can still play for free.")}
  finally{lock.current=false;setBusy(false);}
 }
 useEffect(()=>{
  function receiveInvite(){const token=readPendingInvite();if(token)setPendingInvite(token)}
  receiveInvite();
  setReturnToQuickPlay(!readPendingInvite()&&(wantsQuickPlay()||hasQuickPlayReturn()));
  window.addEventListener("hashchange",receiveInvite);
  void update().then(()=>{
   const login=new URLSearchParams(window.location.search).get("login");
   if(login==="failed"||login==="unavailable")setError("Sign-in was not completed. You can try again.");
  });
  return()=>window.removeEventListener("hashchange",receiveInvite);
 },[]);
 useEffect(()=>{
  if(!data||window.location.hash!=="#hq-friends")return;
  const frame=requestAnimationFrame(()=>{const target=document.getElementById("hq-friends");target?.scrollIntoView({block:"start"});target?.focus({preventScroll:true})});
  return()=>cancelAnimationFrame(frame);
 },[data]);
 function play(){
  if(!data?.profile)return;
  savePlayerName(data.profile);
  router.push(returnToQuickPlay?QUICK_PLAY_PATH:"/play");
 }

 return <section className="hq-account" aria-label="Persistent account">
  <div className="hq-hero" id={!data?.profile?"hq-friends":undefined} tabIndex={!data?.profile?-1:undefined}>
   <div className="hq-hero-copy">
    <div className="hq-stamp">{data?.profile?"MEMBER / SIGNED IN":data?"PLAY YOUR WAY":"PLAYER CLUB"}</div>
    <h2>{data?.profile?<>Hey, <span>{data.profile.name||"Player"}.</span></>:<>Make it <span>your game.</span></>}</h2>
    <p>{data?.profile?"Your table, your progress, your next great round.":"One account. Every device. Your next great round starts here."}</p>
    {pendingInvite&&!data?.profile&&<p role="status">A friend invited you to PILEHEADS. Sign in to accept.</p>}
    {returnToQuickPlay&&!data?.profile&&<><p>Sign in to return to Quick Play and find a real opponent.</p><Link className="hq-play-guest" href={QUICK_PLAY_PATH}>Back to Quick Play</Link></>}
    {data?.enabled&&!data.profile&&!pendingInvite&&!returnToQuickPlay&&<p>Sign in to add friends, challenge rivals and keep score together.</p>}
    {!data&&!error?<ProfileLoading label="Loading your player card…"/>:data?.profile?<button className="hq-primary" disabled={busy} onClick={play}>{returnToQuickPlay?"Back to Quick Play":"Play with account preferences"} <span aria-hidden="true">→</span></button>:data?.enabled?<><button className="hq-primary hq-google" disabled={busy} onClick={()=>void update({action:"login"})}>Continue with Google</button><Link className="hq-play-guest" href="/play">Play without signing in →</Link></>:<Link className="hq-primary" href="/play">Play now →</Link>}
    {data?.admin===true&&<Link className="hq-secondary" href="/control-center">Open Control Center →</Link>}
    {!data?.profile&&<small>Always free to play. No account required.</small>}
   </div>
   <div className="hq-hero-art" aria-hidden="true"><div className="hq-art-card hq-art-back"/><div className="hq-art-card hq-art-front"><span>10</span><svg className="hq-club-emblem" viewBox="0 0 100 120" fill="none" aria-hidden="true"><path d="M20 20h60v28c0 20-12 32-30 37-18-5-30-17-30-37Z" fill="#edc564" stroke="#28231b" strokeWidth="4"/><path d="M32 43h36M39 54h22M50 85v13m-20 0h40" stroke="#28231b" strokeWidth="5" strokeLinecap="round"/><path d="m50 10 5 10 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2Z" fill="#fff3d4" stroke="#28231b" strokeWidth="3" strokeLinejoin="round"/></svg><span>10</span></div><div className="hq-art-label">GOOD GAME.</div></div>
  </div>
  <div className="hq-notices">
  {busy&&data&&<p role="status">Updating your account…</p>}
  {error&&<p role="alert">{error} <button type="button" className="learn-button" disabled={busy} onClick={()=>void update()}>Retry</button></p>}
  {data&&!data.enabled&&!data.profile&&<p role="status">Sign-in is not available yet. Account preferences, saved rounds and optional XP will be available when enabled. You can still play for free.</p>}
  </div>
  {data?.profile&&<>
   <nav className="hq-section-nav" aria-label="Player HQ sections"><a href="#hq-identity">Player card</a><a href="#hq-progress">Progress</a><a href="#hq-history">History</a><a href="#hq-friends">Friends</a><a href="#hq-account-settings">Settings</a></nav>
   <div className="hq-dashboard">
    <section className="hq-panel hq-identity" id="hq-identity" tabIndex={-1} aria-label="Account preferences">
     <div className="hq-panel-top"><div><div className="hq-label">01 / IDENTITY</div><h3>Your player card</h3></div><span className="hq-status">Account</span></div>
     <div className="hq-identity-name"><span className="hq-monogram" aria-hidden="true">{Array.from(data.profile.name.trim()||"P")[0].toUpperCase()}</span><div><strong>{data.profile.name||"Player"}</strong><small>Synced across devices</small></div></div>
     {!editing?<button type="button" className="hq-secondary" disabled={busy||!data.enabled} onClick={()=>setEditing(true)}>Edit profile</button>:<ProfileEditor label="Account nickname" name={name} onName={value=>{setName(value);setSaved(false)}} busy={busy} enabled={data.enabled} saveLabel="Save account preferences" onSave={()=>void update({action:"preferences",name,deck:"refined"})} onCancel={()=>{setName(data.profile!.name);setEditing(false)}}/>}
     {saved&&<p className="hq-feedback" role="status">Account preferences saved.</p>}
     <div className="hq-deck"><img src="/stack-media/stack-home-back-web.webp" width={34} height={48} alt=""/><div><strong>Official PILEHEADS deck</strong><small>One deck. Endless rivalries.</small></div></div><details className="hq-disclosure"><summary>More profile options</summary><button className="hq-secondary" disabled={busy||!data.enabled} onClick={()=>void update({action:"import_guest"})}>Copy guest preferences to account</button></details>
    </section>
    <PlayerProgression/>
    {data.ownerCollectionAvailable===true&&<OwnerCollection/>}
    <SavedRoundHistory/>
    {data.friendsAvailable===true?(data.friendshipRivalriesEnabled===true?<FriendsHub pending={pendingInvite} onClear={clearInvite}/>:<PlayerFriends rivalriesAvailable={data.rivalriesAvailable===true} rivalriesEnabled={data.rivalriesEnabled===true} extendedAvailable={data.extendedRivalriesAvailable===true} extendedEnabled={data.extendedRivalriesEnabled===true} automaticRivalries={false}/>):<section id="hq-friends" tabIndex={-1} className="hq-panel" aria-label="Friends"><h3>Friends &amp; rivals</h3><p>Friend connections are not available right now. You can still invite friends to a private table.</p><Link className="hq-secondary" href="/play#private-table">Play with friends →</Link></section>}
     {data.clubsAvailable===true&&<PlayerClubs/>}
   </div>
   <section className="hq-panel hq-settings" id="hq-account-settings" tabIndex={-1} aria-label="Account settings">
    <div><div className="hq-label">ACCOUNT / CONTROL</div><h3>Your account, your rules.</h3><p>Manage your session or permanently remove your account data.</p></div>
    <div className="hq-actions"><button className="hq-secondary" disabled={busy} onClick={()=>void update({action:"logout"})}>Sign out</button>
    {confirm?<div className="hq-confirm"><p>Delete your account, saved personal history, progression and every signed-in session? Any private clubs you own will also be deleted. Your local games and guest profile are separate. {data.ownerCollectionAvailable===true&&"A claimed owner code stays consumed after account deletion and cannot be reused."}</p><button className="hq-danger" disabled={busy} onClick={()=>void update({action:"delete",confirm:true})}>Delete account permanently</button><button className="hq-secondary" disabled={busy} onClick={()=>setConfirm(false)}>Cancel account deletion</button></div>:<button className="hq-danger" disabled={busy} onClick={()=>setConfirm(true)}>Delete account</button>}</div>
   </section>
  </>}
  {data?.privacyUrl&&<p className="hq-privacy"><a href={data.privacyUrl}>Privacy notice</a> · Your information stays under your control.</p>}
 </section>;
}
