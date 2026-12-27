"use client";
import {useEffect,useState} from "react";
import Link from "./scene-link";
import {arrivalChannel} from "../lib/ga4-events";
import {linkCampaignFromSearch,campaignPlayHref} from "../lib/growth-api";

// Lightweight home hint only. The game route validates the full snapshot
// against the engine before resuming; do not load the engine on the homepage.
function hasUnfinishedSave(){
  try{
    const raw=localStorage.getItem("stack-next-local-save-v1");
    if(!raw||raw.length>1000000)return false;
    const saved=JSON.parse(raw);
    return saved?.version===1&&["setup","play"].includes(saved.game?.phase)&&Array.isArray(saved.game?.people)&&saved.game.people.length>=2&&saved.game.people.length<=5;
  }catch{return false}
}
export default function CampaignPlayLink({href,className,children,current,resumeWhenSaved=false}:{href:string;className?:string;children:React.ReactNode;current?:boolean;resumeWhenSaved?:boolean}){
  const [target,setTarget]=useState(href),[resume,setResume]=useState(false);
  useEffect(()=>{
    setTarget(campaignPlayHref(href,linkCampaignFromSearch(window.location.search)));
    if(!resumeWhenSaved)return;
    const refresh=()=>setResume(hasUnfinishedSave());
    refresh();window.addEventListener("pageshow",refresh);window.addEventListener("storage",refresh);
    return()=>{window.removeEventListener("pageshow",refresh);window.removeEventListener("storage",refresh)};
  },[href,resumeWhenSaved]);
  return <Link prefetch={false} onClick={()=>{arrivalChannel();}} href={resume?"/play#resume-local":target} className={className} aria-current={current?"page":undefined}>{resume?"Resume game":children}</Link>;
}
