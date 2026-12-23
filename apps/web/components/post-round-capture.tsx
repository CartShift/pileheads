"use client";
import {useEffect,useState} from "react";
import type {AggregateChannel} from "../lib/aggregate-client";
import DeckWaitlist from "./deck-waitlist";
const Core=require("../lib/capture-core.cjs") as {
  captureEligible:(state:{submittedAt?:number;dismissedThisVisit?:boolean;submittedThisVisit?:boolean;lastShownAt?:number},now?:number)=>boolean;
};
const VISIT_KEY="pileheads-capture-visit-v1";
const DEVICE_KEY="pileheads-capture-device-v1";
type Visit={dismissed?:boolean;submitted?:boolean;shown?:boolean};
type Device={submittedAt?:number;lastShownAt?:number};
function read<T>(storage:Storage,key:string):T{
  try{return JSON.parse(storage.getItem(key)||"{}") as T;}catch{return {} as T;}
}
function write(storage:Storage,key:string,value:object){
  try{storage.setItem(key,JSON.stringify(value));}catch{/* private mode: prompt simply stays visit-scoped */}
}
/** Secondary email-capture block shown once, under the result and the
 * rematch/invite actions, after the first round completed this visit.
 * It never blocks rematch, invites or leaving: dismissal hides it for
 * the visit, submission pauses it for 30 days on this device, and it is
 * shown at most once per 7 days. When the placement flag is off the
 * inner waitlist renders nothing. */
export default function PostRoundCapture({channel}:{channel?:AggregateChannel}={}){
  const [visible,setVisible]=useState(false);
  const [dismissed,setDismissed]=useState(false);
  useEffect(()=>{
    const visit=read<Visit>(sessionStorage,VISIT_KEY);
    const device=read<Device>(localStorage,DEVICE_KEY);
    const eligible=Core.captureEligible({
      submittedAt:device.submittedAt,
      dismissedThisVisit:visit.dismissed===true,
      submittedThisVisit:visit.submitted===true,
      lastShownAt:visit.shown?0:device.lastShownAt,
    });
    if(eligible){
      setVisible(true);
    }
  },[]);
  if(!visible||dismissed)return null;
  return <section aria-label="Physical deck updates" style={{marginTop:16}}>
    <DeckWaitlist source="post_round_first" channel={channel}
      onShown={()=>{const visit=read<Visit>(sessionStorage,VISIT_KEY);write(sessionStorage,VISIT_KEY,{...visit,shown:true});const device=read<Device>(localStorage,DEVICE_KEY);write(localStorage,DEVICE_KEY,{...device,lastShownAt:Date.now()});}}
      onDismiss={()=>{
        const device=read<Device>(localStorage,DEVICE_KEY);write(localStorage,DEVICE_KEY,{...device,lastShownAt:0});
        const visit=read<Visit>(sessionStorage,VISIT_KEY);
        write(sessionStorage,VISIT_KEY,{...visit,dismissed:true});
        setDismissed(true);
      }}
      onSubmitted={()=>{
        const visit=read<Visit>(sessionStorage,VISIT_KEY);
        write(sessionStorage,VISIT_KEY,{...visit,submitted:true});
        const device=read<Device>(localStorage,DEVICE_KEY);
        write(localStorage,DEVICE_KEY,{...device,submittedAt:Date.now()});
      }}/>
  </section>;
}
