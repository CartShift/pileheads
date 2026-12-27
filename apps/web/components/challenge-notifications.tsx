"use client";
import {useEffect,useRef,useState} from "react";

const pwaEnabled=process.env.NEXT_PUBLIC_PILEHEADS_PWA==="1";
type PushReply={ok:boolean;registered?:boolean;publicKey?:string};
type View={available:boolean;registered:boolean;local:boolean;permission:NotificationPermission|"unsupported";ios:boolean;installed:boolean;ready:boolean};
const unavailable:View={available:false,registered:false,local:false,permission:"unsupported",ios:false,installed:false,ready:false};
async function request(action:string,fields:Record<string,string>={}):Promise<PushReply>{
 const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),8000);
 try{
  const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"push-"+action,...fields}),signal:controller.signal});
  if(res.status===401||res.status===503||res.status===409)return {ok:false};
  if(!res.ok)throw Error("request_failed");
  const data=await res.json();
  if(data?.ok!==true)return {ok:false};
  return {ok:true,registered:data.registered===true,...(typeof data.publicKey==="string"&&/^[A-Za-z0-9_-]{87}$/.test(data.publicKey)?{publicKey:data.publicKey}:{})};
 }finally{window.clearTimeout(timer)}
}
function decode(key:string){
 const raw=atob(key.replace(/-/g,"+").replace(/_/g,"/")+"=");
 const result=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)result[i]=raw.charCodeAt(i);return result;
}
function sameKey(sub:PushSubscription,key:Uint8Array){
 const existing=sub.options.applicationServerKey;
 return !!existing&&existing.byteLength===key.byteLength&&new Uint8Array(existing).every((n,i)=>n===key[i]);
}
async function registrationReady(reg:ServiceWorkerRegistration){
 if(reg.active)return reg;
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("worker_not_ready")),5000)})]);}
 finally{if(timer!==undefined)clearTimeout(timer)}
}
/** A contextual, per-device setting. Never requests browser permissions on mount. */
export default function ChallengeNotifications({showEnable=true}:{showEnable?:boolean}){
 const [view,setView]=useState<View>(unavailable),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const active=useRef(false),working=useRef(false),registration=useRef<ServiceWorkerRegistration|null>(null),key=useRef<string|null>(null);
 async function refresh(){
  if(!pwaEnabled||working.current||!active.current)return;
  working.current=true;
  const nav=navigator as Navigator&{standalone?:boolean};
  const ios=/iPad|iPhone|iPod/.test(nav.userAgent)||(nav.platform==="MacIntel"&&nav.maxTouchPoints>1);
  const installed=window.matchMedia("(display-mode: standalone)").matches||nav.standalone===true;
  const supported=window.isSecureContext&&"Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window&&(!ios||installed);
  let reg:ServiceWorkerRegistration|null=null,sub:PushSubscription|null=null;
  try{
   if(supported){reg=(await navigator.serviceWorker.getRegistration("/"))??null;if(reg?.active)sub=await reg.pushManager.getSubscription();}
   let result=await request("status",sub?{endpoint:sub.endpoint}:{});
   if(!active.current)return;
   if(!result.ok||!result.publicKey){registration.current=null;key.current=null;setView({...unavailable,ios,installed});return;}
   key.current=result.publicKey;
   if(supported&&!reg&&!location.search)reg=await navigator.serviceWorker.register("/pwa-sw.js",{scope:"/",updateViaCache:"none"});
   if(reg){
    try{reg=await registrationReady(reg);const current=await reg.pushManager.getSubscription();if(current?.endpoint!==sub?.endpoint){sub=current;result=await request("status",sub?{endpoint:sub.endpoint}:{});}}
    catch{reg=null;}
   }
   if(!active.current)return;
   registration.current=reg;
   const permission=supported?Notification.permission:"unsupported";
   setView({available:true,registered:result.ok&&result.registered===true&&permission==="granted"&&!!sub,local:!!sub,permission,ios,installed,ready:!!reg?.active&&result.ok});
  }catch{if(active.current)setMessage("Couldn't check notifications. Try again.");}
  finally{working.current=false;}
 }
 useEffect(()=>{
  if(!pwaEnabled)return;
  active.current=true;void refresh();
  const onFocus=()=>{if(!document.hidden)void refresh();};
  window.addEventListener("focus",onFocus);
  return()=>{active.current=false;window.removeEventListener("focus",onFocus);};
 },[]);
 async function enable(){
  const reg=registration.current,publicKey=key.current;
  if(!reg||!publicKey||working.current)return;
  working.current=true;setBusy(true);setMessage("");
  let created:PushSubscription|null=null;
  try{
   const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
   if(permission!=="granted"){setView(v=>({...v,permission,registered:false}));setMessage(permission==="denied"?"Notifications are blocked in your browser settings.":"No problem. Your invitations are still in the game.");return;}
   const applicationServerKey=decode(publicKey);
   let sub=await reg.pushManager.getSubscription();
   if(sub&&!sameKey(sub,applicationServerKey)){await sub.unsubscribe();sub=null;}
   if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});created=sub;}
   const keys=sub.toJSON().keys;
   if(!keys?.p256dh||!keys.auth)throw Error("invalid_subscription");
   const result=await request("enable",{endpoint:sub.endpoint,p256dh:keys.p256dh,auth:keys.auth});
   if(!result.ok||!result.registered)throw Error("subscription_rejected");
   created=null;
   if(active.current){setView(v=>({...v,registered:true,local:true,permission:"granted"}));setMessage("You're ready. We'll let you know when a friend challenges you.");}
  }catch{
   if(created)await created.unsubscribe().catch(()=>{});
   if(active.current)setMessage("Couldn't enable notifications. Check your browser or reset notifications on this device and try again.");
  }finally{working.current=false;if(active.current){setBusy(false);void refresh();}}
 }
 async function disable(){
  if(working.current)return;
  working.current=true;setBusy(true);setMessage("");
  let removed=false,unsubscribed=false;
  try{removed=(await request("disable")).ok;}catch{}
  try{const sub=await registration.current?.pushManager.getSubscription();unsubscribed=!sub||await sub.unsubscribe();}catch{}
  if(active.current){
   if(removed||unsubscribed){setView(v=>({...v,registered:false,local:!unsubscribed&&v.local}));setMessage(removed&&unsubscribed?"Notifications are off on this device.":"Notifications stopped; device cleanup may need another try.");}
   else setMessage("Couldn't turn off notifications. Please try again or use your browser settings.");
  }
  working.current=false;if(active.current){setBusy(false);void refresh();}
 }
 if(!pwaEnabled||!view.available||(!showEnable&&!view.local&&!view.registered))return null;
 return <section className="pwa-install challenge-notifications" aria-label="Game notifications">
  <div><strong>{view.registered?"Game notifications are on":"Never miss a challenge"}</strong><p>Get a browser notification when a friend invites you to play. No marketing, ever.</p></div>
  {view.registered||view.local?<button type="button" className="secondary-button" disabled={busy} onClick={()=>void disable()}>{view.registered?"Turn off on this device":"Reset notifications on this device"}</button>:
   view.ios&&!view.installed?<p>On iPhone or iPad, add PILEHEADS to your Home Screen from Safari, then open it and enable notifications.</p>:
   view.permission==="denied"?<p>Notifications are blocked. Allow them in your browser's site settings to enable them here.</p>:
   view.permission==="unsupported"?<p>This browser doesn't support game notifications. Your invitations are always available in the Friends lobby.</p>:
   <button type="button" className="secondary-button" disabled={busy||!view.ready} onClick={()=>void enable()}>{busy?"Working…":view.ready?"Enable notifications":"Preparing notifications…"}</button>}
  {!view.registered&&view.permission!=="unsupported"&&view.permission!=="denied"&&!view.ready&&<button type="button" className="learn-button" disabled={busy} onClick={()=>void refresh()}>Try again</button>}
  {message&&<p role="status" aria-live="polite">{message}</p>}
 </section>;
}
