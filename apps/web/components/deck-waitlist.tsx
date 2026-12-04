"use client";
import {useEffect,useRef,useState} from "react";
import {growthPost,growthStatus} from "../lib/growth-api";
export default function DeckWaitlist(){
  const [notice,setNotice]=useState<{privacyUrl:string;noticeVersion:string}|null>(null);
  const [email,setEmail]=useState(""),[consent,setConsent]=useState(false),[pending,setPending]=useState(false);
  const [message,setMessage]=useState(""),[failed,setFailed]=useState(false),[statusError,setStatusError]=useState(false),[retry,setRetry]=useState(0),[submitted,setSubmitted]=useState(false);
  const lock=useRef(false);
  const confirmationHeading=useRef<HTMLHeadingElement>(null),emailInput=useRef<HTMLInputElement>(null);
  const returningToForm=useRef(false);
  useEffect(()=>{
    if(submitted)confirmationHeading.current?.focus({preventScroll:true});
    else if(returningToForm.current){
      returningToForm.current=false;
      emailInput.current?.focus({preventScroll:true});
    }
  },[submitted]);
  useEffect(()=>{
    let active=true;setStatusError(false);
    growthStatus().then(s=>{if(active&&s.waitlist&&s.privacyUrl&&s.noticeVersion)setNotice({privacyUrl:s.privacyUrl,noticeVersion:s.noticeVersion});}).catch(()=>{if(active)setStatusError(true)});
    return()=>{active=false};
  },[retry]);
  if(!notice)return statusError?<p role="status">Could not check deck update availability. <button className="secondary-button" type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>:null;
  async function submit(event:React.FormEvent){
    event.preventDefault();
    if(lock.current||!consent||!notice||!email.trim())return;
    lock.current=true;setPending(true);setMessage("");setFailed(false);
    try{
      await growthPost({action:"waitlist_request",email,consent:true,noticeVersion:notice.noticeVersion});
      setEmail("");setConsent(false);setSubmitted(true);
      setMessage("If confirmation is needed, check your inbox (and spam folder) for a confirmation link. Your subscription is not active until confirmed.");
    }catch{setFailed(true);setMessage("Could not confirm your request. Check your inbox before trying again.");}
    finally{lock.current=false;setPending(false);}
  }
  if(submitted)return <section aria-label="Deck update request"><h3 ref={confirmationHeading} tabIndex={-1}>Check your inbox.</h3><p role="status">{message}</p><button className="secondary-button" type="button" onClick={()=>{returningToForm.current=true;setSubmitted(false);setMessage("")}}>Use another email address</button></section>;
  return <form onSubmit={submit} aria-label="Physical deck updates" aria-busy={pending} style={{display:"grid",gap:12,maxWidth:440,marginTop:20}}>
    <h3>Get physical deck updates.</h3>
    <p>One email address, only for updates about the physical PILEHEADS deck. Confirm by email; unsubscribe anytime. This is not a preorder. <a href={notice.privacyUrl} target="_blank" rel="noreferrer">Privacy notice.</a></p>
    <label>Email address <input ref={emailInput} type="email" autoComplete="email" disabled={pending} required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} style={{width:"100%",padding:10,color:"#1a2520",background:"#fffdf4",border:"1px solid currentColor",borderRadius:6}} /></label>
    <label style={{display:"flex",gap:8,alignItems:"start"}}><input type="checkbox" disabled={pending} required checked={consent} onChange={e=>setConsent(e.target.checked)}/>I agree to receive physical deck updates by email.</label>
    <button className="secondary-button" disabled={pending||!consent||!email.trim()} type="submit">{pending?"Requesting…":"Notify me"}</button>
    <p role={failed?"alert":"status"}>{message}</p>
  </form>;
}
