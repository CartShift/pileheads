"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./social-invite.module.css";
const Social=require("../lib/social-invite.cjs") as {challengeUrl:(origin:string,code:string)=>string;destination:(channel:string,url:string)=>string;TEXT:string};
export default function SocialInvite({code,onClose,onCopied}:{code:string;onClose:()=>void;onCopied:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);
 const [url,setUrl]=useState(""),[status,setStatus]=useState(""),[native,setNative]=useState(false),[busy,setBusy]=useState(false);
 useEffect(()=>{setUrl(Social.challengeUrl(window.location.origin,code));setNative(typeof navigator.share==="function");const d=dialog.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[code]);
 async function copy(){try{await navigator.clipboard.writeText(url);setStatus("Challenge link copied.");onCopied()}catch{input.current?.focus();input.current?.select();setStatus("Select and copy the link, then paste it into your chat.")}}
 async function share(){if(busy)return;setBusy(true);try{await navigator.share({title:"PILEHEADS challenge",text:Social.TEXT,url});setStatus("Share sheet completed.");onCopied()}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))await copy()}finally{setBusy(false)}}
 return <dialog ref={dialog} className={styles.dialog} aria-labelledby="social-invite-title" onCancel={e=>{e.preventDefault();onClose()}}>
  <button type="button" className={styles.close} aria-label="Close invitation" onClick={onClose}>×</button>
  <div className={styles.hero}><img src="/stack-media/pile-city/mascot-hero.webp" width={104} height={116} alt=""/><div><p>CHALLENGE A FRIEND</p><h2 id="social-invite-title">Think you can beat me?</h2></div></div>
  <p>Send your table link. Anyone with it can try to join, so share it with people you want to play against.</p>
  <div className={styles.actions}>
   {native&&<button type="button" disabled={!url||busy} onClick={()=>void share()}>Share / Messenger</button>}
   {url&&<><a href={Social.destination("facebook",url)} target="_blank" rel="noopener noreferrer">Facebook</a><a href={Social.destination("whatsapp",url)} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}
   <button type="button" disabled={!url} onClick={()=>void copy()}>Copy link</button>
  </div>
  {!native&&<p className={styles.hint}>For Messenger, copy the link and paste it into a private chat.</p>}
  <label className={styles.link}>Challenge link<input ref={input} readOnly value={url} onFocus={e=>e.target.select()}/></label>
  <p className={styles.hint}>No account or app download needed. Sharing does not add a friend or enable rivalry statistics.</p>
  <p role="status" className={styles.status}>{status}</p>
 </dialog>
}
