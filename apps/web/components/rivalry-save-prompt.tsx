"use client";
import {useState,type ComponentProps} from "react";
import RoundHistoryConsent from "./round-history-consent";
export default function RivalrySavePrompt(props:ComponentProps<typeof RoundHistoryConsent>){
 const [open,setOpen]=useState(false);
 return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Save this round for your rivalries (optional)</summary>{open&&<RoundHistoryConsent {...props}/>}</details>;
}
