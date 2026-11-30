"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ProfileLoading} from "./profile-hq-controls";
type Ownership={available:boolean;redemptionEnabled?:boolean;physicalOwner?:boolean};
export default function OwnerCollection(){
 const [status,setStatus]=useState<Ownership|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
  setError(false);setStatus(null);
  void (async()=>{try{
   const r=await fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"redemption_status"}),signal:c.signal});
   if(!r.ok)throw Error();const v=await r.json();
   if(typeof v.available!=="boolean"||(v.available&&(typeof v.physicalOwner!=="boolean"||typeof v.redemptionEnabled!=="boolean")))throw Error();
   if(live)setStatus(v);
  }catch{if(live)setError(true)}finally{clearTimeout(timer)}})();
  return()=>{live=false;clearTimeout(timer);c.abort()};
 },[retry]);
 if(status?.available===false)return null;
 return <section className="hq-panel hq-owner" aria-label="Physical deck collection">
  <div className="hq-panel-top"><div><div className="hq-label">COLLECTION / 01</div><h3>From table to screen.</h3></div>{status?.physicalOwner&&<span className="hq-status hq-owner-status">Verified owner</span>}</div>
  {error?<p role="alert">Could not load your collection. <button className="learn-button" onClick={()=>setRetry(x=>x+1)}>Retry collection</button></p>:!status?<ProfileLoading label="Loading your collection…"/>:
   <><div className="hq-owner-card" data-owned={status.physicalOwner===true}>
    <img src="/stack-media/stack-home-back-web.webp" width={52} height={73} alt=""/>
    <div><small>COLLECTOR BADGE / ORIGINAL</small><strong>Original Deck Owner</strong><span>{status.physicalOwner?"Unlocked · verified physical deck":"Not unlocked yet"}</span></div>
    <span className="hq-owner-mark" aria-hidden="true">{status.physicalOwner?"★":"◇"}</span>
   </div>
   {status.physicalOwner?<p>Your physical deck is linked to your account. This collector badge does not change XP, matchmaking or gameplay.</p>:status.redemptionEnabled?<><p>Have an owner code inside your physical deck? Unlock this private collector badge.</p><Link className="hq-primary" href="/redeem">Redeem owner code →</Link></>:<p>New owner-code claims are currently unavailable.</p>}
   </>}
 </section>
}
