"use client";
import {ANALYTICS_PREFERENCE,analyticsRejected,type AggregateChannel} from "./aggregate-client";
const Core=require("./capture-core.cjs") as {
  buildGa4Event:(name:string,params?:Record<string,string>)=>{name:string;params:Record<string,string>}|null;
  visitChannel:(storage:Storage,search:string,referrer:string,invite?:boolean)=>AggregateChannel;
};
export const arrivalChannel=(invite=false):AggregateChannel=>{
  if(typeof window==="undefined")return "direct";
  try{return Core.visitChannel(sessionStorage,location.search,document.referrer,invite);}catch{return "direct";}
};
/** Fire a closed-category GA4 funnel event. No-ops unless the visitor has
 * granted analytics consent and gtag was initialised by GoogleAnalytics
 * with a sanitised page location. Params are validated against closed
 * lists in capture-core, so no PII can be attached. */
export function trackGa4(name:string,params:Record<string,string>={}){
  try{
    if(typeof window==="undefined"||analyticsRejected())return;
    if(localStorage.getItem(ANALYTICS_PREFERENCE)!=="granted")return;
    const event=Core.buildGa4Event(name,params);
    const gtag=(window as unknown as {gtag?:(...args:unknown[])=>void}).gtag;
    if(!event||typeof gtag!=="function")return;
    gtag("event",event.name,event.params);
  }catch{/* measurement must never break play */}
}
