"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {GameRoomHeader} from "./site-header";
import styles from "./qr-entry.module.css";
type State="loading"|"unavailable"|"login"|"ready"|"owned"|"error";
export default function RedeemOwner(){
 const [state,setState]=useState<State>("loading"),[code,setCode]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 async function post(body:object){return fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}
 useEffect(()=>{let live=true;void (async()=>{try{
 const r=await post({action:"redemption_status"});
 if(!live)return;
 if(r.status===401){setState("login");return;}
 if(!r.ok){setState("error");return;}
 const data=await r.json();if(live)setState(data.available!==true?"unavailable":data.physicalOwner===true?"owned":data.redemptionEnabled===true?"ready":"unavailable");
 }catch{if(live)setState("error");}})();return()=>{live=false};},[]);
 async function claim(e:React.FormEvent){e.preventDefault();if(lock.current||state!=="ready")return;lock.current=true;setBusy(true);setMessage("");
 try{const r=await post({action:"redeem_owner",code});
 if(r.ok){const data=await r.json();if(data.physicalOwner===true){setCode("");setState("owned");return;}}
 if(r.status===401){setCode("");setState("login");return;}
 setMessage(r.status===409?"This code is invalid or has already been used.":r.status===400?"Check the format on your owner card.":"Could not redeem right now. Please try again.");
 }catch{setMessage("Could not redeem right now. Please try again.");}finally{lock.current=false;setBusy(false);}
 }
 return <div className="launch-public game-world game-world-public"><GameRoomHeader skipTo="game-world-content"/><main className={styles.main} id="game-world-content" tabIndex={-1}><section className={styles.owners}>
 <p className={styles.eyebrow}>PHYSICAL DECK</p><h1>Redeem your owner code</h1>
 {state==="loading"&&<p role="status">Checking availability…</p>}
 {state==="unavailable"&&<p>Owner code redemption is not open yet. You can still play for free.</p>}
 {state==="error"&&<p>Redemption is temporarily unavailable. Please try again later.</p>}
 {state==="login"&&<><p>Sign in to your player profile first, then return here with your code.</p><Link className="public-cta" href="/profile">Open player profile</Link></>}
 {state==="owned"&&<div className={styles.unlock} role="status"><img src="/stack-media/stack-home-back-web.webp" alt="" width={72} height={101}/><div><p className={styles.eyebrow}>COLLECTOR BADGE UNLOCKED</p><h2>Original Deck Owner</h2><p>Your verified badge is now in Player HQ. No paid subscription or gameplay advantage has been activated.</p></div></div>}
 {state==="ready"&&<form className={styles.form} onSubmit={claim}><label htmlFor="owner-code">Owner code from inside your deck</label><input id="owner-code" value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={39} required/><button className="public-cta" type="submit" disabled={busy}>{busy?"Redeeming…":"Redeem code"}</button></form>}
 {state==="owned"&&<Link className="public-cta" href="/profile">See my collection →</Link>}
 <p role="status">{message}</p><div className={styles.links}><Link href="/play">Play free</Link><Link href="/join">Back to the community</Link></div>
 </section></main></div>
}
