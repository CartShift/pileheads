"use client";
import {useEffect,useId,useRef,useState} from "react";
import styles from "./deck-share.module.css";

type DeckShareProps={
  /** Canonical public URL to share. Defaults to the current page without
   * query string or fragment, so private parameters are never shared. */
  url?:string;
  title?:string;
  text?:string;
  compact?:boolean;
};

const DEFAULT_TITLE="PILEHEADS physical deck";
const DEFAULT_TEXT="The physical PILEHEADS deck is in playtesting. See the 58-card game and play it online for free:";

function pageUrl(override?:string):string{
  if(override)return override;
  return window.location.origin+window.location.pathname;
}

/** Accessible share/copy for a public page. Uses the native share sheet
 * when available, falls back to the clipboard, then to a selectable link
 * field the visitor can copy manually. No tracking parameters are added. */
export default function DeckShare({url,title=DEFAULT_TITLE,text=DEFAULT_TEXT,compact=false}:DeckShareProps={}){
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [canShare,setCanShare]=useState(false);
  const [manualUrl,setManualUrl]=useState("");
  const manualInput=useRef<HTMLInputElement>(null);
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const manualId=`deck-share-link-${uid}`;

  useEffect(()=>{setCanShare(typeof navigator.share==="function");},[]);
  useEffect(()=>{
    if(manualUrl){manualInput.current?.focus();manualInput.current?.select();}
  },[manualUrl]);

  async function copyLink(target:string):Promise<boolean>{
    try{
      if(!navigator.clipboard?.writeText)throw new Error("clipboard_unsupported");
      await navigator.clipboard.writeText(target);
      return true;
    }catch{
      // Older browsers and denied clipboard permission: try the legacy
      // selection copy, then reveal a manual field as the last resort.
      try{
        const field=document.createElement("textarea");
        field.value=target;
        field.setAttribute("readonly","");
        field.style.position="absolute";
        field.style.left="-9999px";
        document.body.appendChild(field);
        field.select();
        const copied=document.execCommand("copy");
        field.remove();
        if(copied)return true;
      }catch{/* fall through to the manual field */}
      setManualUrl(target);
      setStatus("Copying did not work automatically. The link is selected below so you can copy it manually.");
      return false;
    }
  }

  async function share(){
    if(busy)return;
    setBusy(true);setStatus("");
    const target=pageUrl(url);
    try{
      if(typeof navigator.share==="function"){
        try{
          await navigator.share({title,text,url:target});
          setStatus("Thanks for sharing PILEHEADS.");
          return;
        }catch(error){
          if(error instanceof Error&&error.name==="AbortError"){
            setStatus("Sharing cancelled. Nothing was sent.");
            return;
          }
          // Native sharing unavailable or rejected: copy instead.
        }
      }
      if(await copyLink(target))setStatus("Link copied. Paste it anywhere to share PILEHEADS.");
    }finally{setBusy(false);}
  }

  async function copy(){
    if(busy)return;
    setBusy(true);setStatus("");
    try{
      if(await copyLink(pageUrl(url)))setStatus("Link copied. Paste it anywhere to share PILEHEADS.");
    }finally{setBusy(false);}
  }

  return <section aria-label="Share PILEHEADS" className={styles.share}>
    <h3>Know a rival who needs this?</h3>
    <p>{compact?"Share the physical deck with your game-night crew.":"Share this page with your game-night crew. The link carries no tracking parameters."}</p>
    <div className={styles.actions}>
      <button type="button" className="secondary-button" disabled={busy} onClick={()=>void share()}>
        {canShare?"Share this page":compact?"Copy link":"Share by copying the link"}
      </button>
      {(!compact||canShare)&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void copy()}>
        Copy link
      </button>}
    </div>
    <p role="status" aria-live="polite" className={styles.status}>{status}</p>
    {manualUrl?<div className={styles.manual}>
      <label htmlFor={manualId}>Link to copy</label>
      <input
        ref={manualInput} id={manualId} type="text" readOnly value={manualUrl}
        onFocus={event=>event.target.select()}
      />
    </div>:null}
  </section>;
}
