"use client";
import {useEffect,useId,useRef,useState} from "react";
import {growthStatus} from "../lib/growth-api";
import {arrivalChannel,trackGa4} from "../lib/ga4-events";

/** Fixed page category sent with a signup request for aggregate counting.
 * It is never joined to the email address; see
 * docs/WAITLIST-ACTIVATION.md. Callers pass their own page: the homepage
 * passes "home", /shop passes "shop" and /deck passes "deck". */
export type DeckWaitlistSource="home"|"shop"|"deck"|"post_round_first";

type Notice={privacyUrl:string;noticeVersion:string};
type Phase="loading"|"disabled"|"status-error"|"ready"|"submitted";

const EMAIL_PATTERN=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

/** Mirrors the server-side address rules in scripts/growth-core.cjs so the
 * visitor gets the same answer before anything is sent. The server remains
 * authoritative. Returns a visitor-facing message, or "" when acceptable. */
function emailProblem(value:string):string{
  const email=value.trim().toLowerCase();
  if(!email)return "Enter your email address.";
  if(email.length>254||!EMAIL_PATTERN.test(email))return "That email address does not look complete. Check it and try again.";
  const [local,domain]=email.split("@");
  if(local.length>64||local.startsWith(".")||local.endsWith(".")||local.includes("..")||
     domain.split(".").some(part=>part.length>63||part.startsWith("-")||part.endsWith("-")))
    return "That email address does not look complete. Check it and try again.";
  return "";
}

const sectionStyle:React.CSSProperties={display:"grid",gap:12,maxWidth:460,marginTop:20,textAlign:"start"};
const visuallyHidden:React.CSSProperties={position:"absolute",width:1,height:1,overflow:"hidden",clip:"rect(0 0 0 0)",clipPath:"inset(50%)",whiteSpace:"nowrap"};

export default function DeckWaitlist({source="unknown",onDismiss,onSubmitted}:{source?:DeckWaitlistSource|"unknown";onDismiss?:()=>void;onSubmitted?:()=>void}={}){
  const postRound=source==="post_round_first";
  const [expanded,setExpanded]=useState(false);
  const [phase,setPhase]=useState<Phase>("loading");
  const [notice,setNotice]=useState<Notice|null>(null);
  const [email,setEmail]=useState(""),[consent,setConsent]=useState(false),[honeypot,setHoneypot]=useState("");
  const [pending,setPending]=useState(false);
  const [emailError,setEmailError]=useState(""),[consentError,setConsentError]=useState("");
  const [formError,setFormError]=useState("");
  const [retry,setRetry]=useState(0);
  const lock=useRef(false);
  const confirmationHeading=useRef<HTMLHeadingElement>(null);
  const emailInput=useRef<HTMLInputElement>(null);
  const consentInput=useRef<HTMLInputElement>(null);
  const errorSummary=useRef<HTMLParagraphElement>(null);
  const returningToForm=useRef(false);
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const emailId=`deck-waitlist-email-${uid}`,consentId=`deck-waitlist-consent-${uid}`;
  const emailErrorId=`${emailId}-error`,consentErrorId=`${consentId}-error`,hintId=`${emailId}-hint`;

  useEffect(()=>{
    if(expanded)emailInput.current?.focus();
  },[expanded]);
  useEffect(()=>{
    if(phase==="submitted")confirmationHeading.current?.focus({preventScroll:true});
    else if(phase==="ready"&&returningToForm.current){
      returningToForm.current=false;
      emailInput.current?.focus({preventScroll:true});
    }
  },[phase]);

  useEffect(()=>{
    let active=true;
    setPhase("loading");
    growthStatus().then(status=>{
      if(!active)return;
      if(status.waitlist&&(!postRound||status.postRoundCapture)&&status.privacyUrl&&status.noticeVersion){
        setNotice({privacyUrl:status.privacyUrl,noticeVersion:status.noticeVersion});
        setPhase("ready");
      }else{
        // Honest unavailable state instead of disappearing: the visitor
        // learns updates are not open yet and that nothing was collected.
        setNotice(null);
        setPhase("disabled");
      }
    }).catch(()=>{if(active)setPhase("status-error");});
    return()=>{active=false};
  },[retry]);

  const shownRef=useRef(false);
  useEffect(()=>{
    if(postRound&&phase==="ready"&&!shownRef.current){
      shownRef.current=true;
      trackGa4("capture_prompt_shown",{placement:"post_round_first"});
    }
  },[postRound,phase]);

  async function submit(event:React.FormEvent){
    event.preventDefault();
    if(lock.current||!notice)return;
    const problem=emailProblem(email);
    setEmailError(problem);
    setConsentError(consent?"":"Tick the box to agree to deck update emails. Without it we cannot add you.");
    setFormError("");
    if(problem){emailInput.current?.focus();return;}
    if(!consent){consentInput.current?.focus();return;}
    if(postRound)trackGa4("capture_submit",{placement:"post_round_first",source_channel:arrivalChannel()});
    lock.current=true;setPending(true);
    try{
      const response=await fetch("/api/growth",{
        method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
        headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(15000),
        body:JSON.stringify({
          action:"waitlist_request",
          email:email.trim(),
          consent:true,
          noticeVersion:notice.noticeVersion,
          source,
          channel:arrivalChannel(),
          contactWebsite:honeypot,
        }),
      });
      if(response.ok){
        setEmail("");setConsent(false);setHoneypot("");
        onSubmitted?.();
        setPhase("submitted");
        return;
      }
      const data=await response.json().catch(()=>null) as {error?:string}|null;
      if(response.status===429){
        setFormError("Too many requests today, so signups are paused for now. Nothing was added. Please try again tomorrow.");
      }else if(data?.error==="disabled"){
        setNotice(null);
        setPhase("disabled");
        return;
      }else if(response.status===503){
        setFormError("Could not confirm your request. Nothing was added; please try again in a moment.");
      }else if(response.status===400){
        setFormError("That request could not be accepted. Check your email address, and reload the page in case the privacy notice changed. Nothing was added.");
      }else{
        setFormError("Something went wrong and we cannot tell whether your request arrived. Check your inbox before trying again, so you do not get duplicate emails.");
      }
      requestAnimationFrame(()=>errorSummary.current?.focus({preventScroll:true}));
    }catch{
      setFormError("The request did not complete and we cannot tell whether it arrived. Check your inbox (and spam folder) before trying again.");
      requestAnimationFrame(()=>errorSummary.current?.focus({preventScroll:true}));
    }finally{
      lock.current=false;setPending(false);
    }
  }

  if(postRound&&(phase==="loading"||phase==="status-error"||phase==="disabled"))return null;
  if(phase==="loading"){
    return <section aria-label="Physical deck updates" style={sectionStyle}>
      <h3>Get physical deck updates.</h3>
      <p role="status" aria-live="polite">Checking whether deck updates are open…</p>
    </section>;
  }

  if(phase==="status-error"){
    return <section aria-label="Physical deck updates" style={sectionStyle}>
      <h3>Get physical deck updates.</h3>
      <p role="status">Could not check deck update availability. No email address is being collected here right now.</p>
      <p>
        <button className="secondary-button" type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button>{" "}
        <a href="/play">Play online for free</a> while you wait.
      </p>
    </section>;
  }

  if(phase==="disabled"){
    return <section aria-label="Physical deck updates" style={sectionStyle}>
      <h3>Deck updates are not open yet.</h3>
      <p role="status">
        {source==="home" ? "The email list is closed. No email address is collected on this page right now." : <>
        The physical deck is still in playtesting and the email list has not
        opened, so there is nothing to sign up for here yet and no email
        address is collected on this page right now. This is not a preorder:
        no price, release date or reservation has been announced.</>}
      </p>
      {source!=="home"&&<p>
        <a href="/play">Play the same 58-card game online for free</a>, or{" "}
        <a href="/deck">explore the cards</a> and check back here when the
        list opens.
      </p>}
    </section>;
  }

  if(phase==="submitted"){
    // One privacy-safe message for every accepted request. The server
    // answers identically for a new address, a pending confirmation, an
    // already-confirmed address and a suppressed address, so this wording
    // must not claim to know which case applies.
    return <section aria-label="Deck update request" style={sectionStyle}>
      <h3 ref={confirmationHeading} tabIndex={-1}>Check your inbox.</h3>
      {!postRound&&<p>Request received.</p>}
      <p role="status" aria-live="polite">
        {postRound?"If you’re new, follow the link in your email to confirm. Check spam too. Already confirmed? You’re all set.":<>If this address still needs confirmation, a confirmation link is on
        its way: open it to activate your subscription, and check your spam
        folder if you do not see it. If you had already confirmed this
        address, you are already on the list and no new confirmation is
        needed. Your subscription is not active until confirmed. You can
        unsubscribe at any time.</>}
      </p>
      {!postRound&&<p>
        <button className="secondary-button" type="button" onClick={()=>{
          returningToForm.current=true;
          setFormError("");
          setPhase("ready");
        }}>Use another email address</button>
      </p>}
    </section>;
  }

  if(postRound&&!expanded)return (
    <button type="button" className="round-deck" onClick={()=>setExpanded(true)}>
      <span className="round-pack" aria-hidden="true"/>
      <strong>The physical deck is coming!</strong>
      <span className="round-notify">Get notified</span>
    </button>
  );

  return <form onSubmit={submit} noValidate aria-label="Physical deck updates" aria-busy={pending} style={sectionStyle}>
    <h3>{postRound?"Get deck updates":"Get physical deck updates."}</h3>
    <p id={hintId}>
      {postRound?"Confirm by email. Unsubscribe anytime.":"One email address, only for updates about the physical PILEHEADS deck. Confirm by email; unsubscribe anytime. This is not a preorder and no payment or reservation is taken."}{" "}
      <a href={notice?.privacyUrl} target="_blank" rel="noreferrer">Privacy notice</a>
      {!postRound&&notice?<> (notice version {notice.noticeVersion})</>:null}.
    </p>
    <div>
      <label htmlFor={emailId}>Email address</label>
      <input
        ref={emailInput} id={emailId} name="email" type="email" autoComplete="email"
        inputMode="email" disabled={pending} required maxLength={254} value={email}
        aria-invalid={emailError?true:undefined}
        aria-describedby={emailError?`${hintId} ${emailErrorId}`:hintId}
        onChange={event=>{setEmail(event.target.value);if(emailError)setEmailError("");}}
        style={{width:"100%",padding:10,color:"#1a2520",background:"#fffdf4",border:"1px solid currentColor",borderRadius:6,boxSizing:"border-box"}}
      />
      {emailError?<p id={emailErrorId} role="alert" style={{margin:"6px 0 0"}}>{emailError}</p>:null}
    </div>
    {/* Honeypot: hidden from people, tempting to bulk signup bots. A filled
        value gets the same generic success response server-side, with
        nothing stored or sent. */}
    <div style={visuallyHidden} aria-hidden="true">
      <label>
        Leave this field empty
        <input
          name="contactWebsite" type="text" autoComplete="off" tabIndex={-1}
          value={honeypot} onChange={event=>setHoneypot(event.target.value)}
        />
      </label>
    </div>
    <div>
      <label htmlFor={consentId} style={{display:"flex",gap:8,alignItems:"start"}}>
        <input
          ref={consentInput} id={consentId} type="checkbox" disabled={pending} required
          checked={consent}
          aria-invalid={consentError?true:undefined}
          aria-describedby={consentError?consentErrorId:undefined}
          onChange={event=>{setConsent(event.target.checked);if(consentError)setConsentError("");}}
        />
        <span>{postRound?"Email me about the PILEHEADS deck launch and playtests.":"I agree to receive physical deck updates by email, including launch news and availability. I understand I must confirm by email and can unsubscribe at any time."}</span>
      </label>
      {consentError?<p id={consentErrorId} role="alert" style={{margin:"6px 0 0"}}>{consentError}</p>:null}
    </div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button className="secondary-button" disabled={pending} type="submit" style={{minHeight:44}}>
        {pending?"Requesting…":"Notify me"}
      </button>
      {postRound&&<button className="secondary-button" disabled={pending} type="button" style={{minHeight:44}}
        onClick={()=>{trackGa4("capture_dismiss",{placement:"post_round_first"});onDismiss?.();}}>Not now</button>}
    </div>
    {formError
      ?<p ref={errorSummary} tabIndex={-1} role="alert" aria-live="assertive">{formError}</p>
      :<p role="status" aria-live="polite">{pending?"Sending your request…":""}</p>}
  </form>;
}
