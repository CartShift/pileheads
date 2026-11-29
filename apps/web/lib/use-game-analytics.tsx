"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";

type Mode="local"|"online";
type ProductEvent="game_open"|"game_start"|"game_complete"|"rematch_start"|"room_created"|"room_joined"|"invite_copied"|"invite_shared"|"result_shared"|"tutorial_begin"|"tutorial_complete"|"login"|"sign_up";
type Payload={event:ProductEvent;mode?:Mode};
const Core=require("./ga4-core.cjs") as {analyticsConfig:(id?:string,enabled?:string)=>{id:string;enabled:boolean;privacy:string};isProductionHost:(host:string)=>boolean};
const Game=require("./ga4-gameplay.cjs") as {payload:(event:ProductEvent,mode?:Mode)=>Payload|null;routeForEvent:(event:ProductEvent)=>string|null};
const cfg=Core.analyticsConfig(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,process.env.NEXT_PUBLIC_GA4_ENABLED);
// Production activation requires explicit approval; isolated CI uses its synthetic stream.
const gameplayEnabled=cfg.enabled&&(process.env.NEXT_PUBLIC_GA4_GAMEPLAY_ENABLED==="1"||cfg.id==="G-CITEST0001");
const consentStorage="pileheads-game-analytics-v1";
const marketingConsentStorage="pileheads-ga4-consent-v1";
type Choice="granted"|"denied";
function clearCookiesIfUnused(){
  try{if(localStorage.getItem(marketingConsentStorage)==="granted")return;}catch{}
  for(const entry of document.cookie.split(";")){
    const name=entry.trim().split("=")[0];
    if(!/^_ga(?:_[A-Z0-9]+)?$/i.test(name))continue;
    for(const domain of ["","; Domain="+location.hostname,"; Domain=pileheads.com"])
      document.cookie=name+"=; Max-Age=0; Path=/; SameSite=Lax"+domain;
  }
}
export function useGameAnalytics(){
  const path=usePathname();
  const [available,setAvailable]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  const [choice,setChoice]=useState<Choice|null>(null);
  const allowed=useRef(false);
  const frame=useRef<HTMLIFrameElement|null>(null);
  const ready=useRef(false);
  const queue=useRef<Payload[]>([]);
  const emit=useCallback((event:ProductEvent,mode?:Mode)=>{
    if(!allowed.current||!gameplayEnabled||location.pathname.replace(/\/+$/,"")!==Game.routeForEvent(event)||!Core.isProductionHost(location.hostname))return;
    const value=Game.payload(event,mode);
    if(!value)return;
    if(ready.current&&frame.current?.contentWindow)
      frame.current.contentWindow.postMessage({type:"pileheads-game-event",...value},location.origin);
    else if(queue.current.length<32)queue.current.push(value);
  },[]);
  const close=useCallback(()=>{
    allowed.current=false;ready.current=false;queue.current=[];
    const old=frame.current;frame.current=null;
    old?.contentWindow?.postMessage({type:"pileheads-game-stop"},location.origin);
    old?.remove();
  },[]);
  useEffect(()=>{
    setHydrated(true);
    if(!gameplayEnabled||!Core.isProductionHost(location.hostname))return;
    setAvailable(true);
    function apply(value:string|null){
      const next=value==="granted"?"granted":value==="denied"?"denied":null;
      if(next!=="granted"){close();clearCookiesIfUnused();}
      setChoice(next);
    }
    try{apply(localStorage.getItem(consentStorage));}catch{}
    function sync(e:StorageEvent){if(e.key===consentStorage||e.key===null)apply(e.newValue);}
    window.addEventListener("storage",sync);
    return()=>{window.removeEventListener("storage",sync);close();};
  },[close]);
  useEffect(()=>{
    const route=path?.replace(/\/+$/,"");
    if(!available||choice!=="granted"||(route!=="/play"&&route!=="/profile"))return;
    allowed.current=true;
    ready.current=false;
    queue.current=[];
    const el=document.createElement("iframe");
    el.hidden=true;el.title="Optional gameplay measurement";el.tabIndex=-1;
    el.setAttribute("aria-hidden","true");el.referrerPolicy="no-referrer";
    el.src="/analytics/bridge";
    frame.current=el;
    function receive(e:MessageEvent){
      if(e.origin!==location.origin||e.source!==el.contentWindow||!allowed.current)return;
      if(e.data?.type==="pileheads-game-ready"){
        el.contentWindow?.postMessage({type:"pileheads-game-init",id:cfg.id,route},location.origin);
      }else if(e.data?.type==="pileheads-game-initialized"&&!ready.current){
        ready.current=true;
        const pending=queue.current.splice(0);
        for(const value of pending)el.contentWindow?.postMessage({type:"pileheads-game-event",...value},location.origin);
      }
    }
    window.addEventListener("message",receive);
    document.body.appendChild(el);
    if(route==="/play")emit("game_open");
    return()=>{window.removeEventListener("message",receive);close();};
  },[available,choice,path,emit,close]);
  const choose=useCallback((next:Choice)=>{
    if(next==="denied"){close();clearCookiesIfUnused();}
    try{localStorage.setItem(consentStorage,next);}catch{}
    setChoice(next);
  },[close]);
  return {available,hydrated,choice,active:available&&choice==="granted",choose,emit};
}
export function GameAnalyticsConsent({analytics}:{analytics:ReturnType<typeof useGameAnalytics>}){
  if(!analytics.available)return null;
  return <section aria-label="Optional Google gameplay analytics" style={{padding:12,border:"1px solid currentColor",borderRadius:8,margin:"10px 0",maxWidth:540}}>
    <strong>Optional gameplay analytics</strong>
    <p>Allow Google Analytics to measure game starts, completions, rematches, practice drills, successful room or share actions and successful account sign-ins or registrations. No room codes, player names, cards or account identifiers are sent as event parameters. This is separate from website and first-party session measurement. Playing does not require consent.</p>
    <p><a href={cfg.privacy} target="_blank" rel="noreferrer">Privacy notice</a></p>
    {analytics.active?<button type="button" className="secondary-button" onClick={()=>analytics.choose("denied")}>Stop gameplay analytics</button>:<><button type="button" className="secondary-button" onClick={()=>analytics.choose("granted")}>Allow gameplay analytics</button>{analytics.choice===null&&<button type="button" className="learn-button" onClick={()=>analytics.choose("denied")}>Reject gameplay analytics</button>}</>}
  </section>;
}
