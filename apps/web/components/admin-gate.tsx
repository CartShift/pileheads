"use client";
import {useEffect,useState,useRef,type ReactNode} from "react";
import Link from "next/link";
export default function AdminGate({children}:{children:ReactNode}){
 const [state,setState]=useState<"loading"|"allowed"|"denied"|"error">("loading"),[busy,setBusy]=useState(false);
 const mounted=useRef(false),seq=useRef(0);
 async function check(){const id=++seq.current;try{
  const res=await fetch("/api/account",{credentials:"same-origin",cache:"no-store"});
  if(!res.ok)throw Error();
  const data=await res.json();
  if(mounted.current&&id===seq.current)setState(data.admin===true&&data.profile?"allowed":"denied");
 }catch{if(mounted.current&&id===seq.current)setState("error");}}
 useEffect(()=>{mounted.current=true;void check();const focus=()=>{if(document.visibilityState==="visible"){setState("loading");void check();}};window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);return()=>{mounted.current=false;seq.current++;window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};},[]);
 async function login(){if(busy)return;setBusy(true);try{
  const res=await fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"admin_login"})});
  if(!res.ok)throw Error();
  const url=new URL((await res.json()).url);
  if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw Error();
  window.location.assign(url.href);
 }catch{setState("error");setBusy(false);}}
 if(state==="allowed")return <>{children}</>;
 return <main style={{maxWidth:600,margin:"64px auto",padding:"0 20px",fontFamily:"system-ui"}}><p>PILEHEADS / OPERATIONS</p><h1>Admin access</h1>{state==="loading"?<p role="status">Checking your account…</p>:<><p>{state==="error"?"Access could not be verified.":"An authorized Google account is required."}</p><button disabled={busy} onClick={()=>void login()}>Continue with Google</button> <button disabled={busy} onClick={()=>void check()}>Retry</button></>}<p><Link href="/profile">Player profile</Link> · <Link href="/">Back to PILEHEADS</Link></p></main>;
}
