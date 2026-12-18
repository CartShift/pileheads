"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {analyticsPolicy,analyticsRejected,ANALYTICS_PREFERENCE,pageMetric,recordAggregate} from "../lib/aggregate-client";
import {arrivalChannel,trackGa4} from "../lib/ga4-events";

type Page={page_title:string;page_location:string};
const Core=require("../lib/ga4-core.cjs") as {
  pageFor:(path:string,search?:string)=>Page|null;
  safeReferrer:(url:string)=>string;
  isProductionHost:(host:string)=>boolean;
  analyticsConfig:(override?:string,switchValue?:string)=>{id:string;privacy:string;enabled:boolean};
};
const {id:ID,privacy:PRIVACY,enabled:ENABLED}=Core.analyticsConfig(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,process.env.NEXT_PUBLIC_GA4_ENABLED);
const KEY=ANALYTICS_PREFERENCE;
type Choice="granted"|"denied";
type TagWindow=Window&{dataLayer?:unknown[];gtag?:(...args:unknown[])=>void;[key:`ga-disable-${string}`]:boolean|undefined};
const tag=()=>window as unknown as TagWindow;
const denyAds={ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"} as const;
let initialized=false;
function disable(){tag()[`ga-disable-${ID}`]=true;}
function enable(page:Page,referrer:string){
  const w=tag();
  w[`ga-disable-${ID}`]=false;
  if(!initialized){
    w.dataLayer=w.dataLayer||[];
    w.gtag=function(){w.dataLayer!.push(arguments);};
    w.gtag("consent","default",{analytics_storage:"denied",...denyAds});
    w.gtag("consent","update",{analytics_storage:"granted",...denyAds});
    w.gtag("js",new Date());
    w.gtag("config",ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:page.page_location,page_title:page.page_title,page_referrer:referrer});
    const script=document.createElement("script");
    script.async=true;
    script.referrerPolicy="no-referrer";
    script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(ID);
    document.head.appendChild(script);
    initialized=true;
  }else{
    w.gtag?.("consent","update",{analytics_storage:"granted",...denyAds});
  }
}
function clearAnalyticsCookies(){
  for(const entry of document.cookie.split(";")){
    const name=entry.trim().split("=")[0];
    if(!/^_ga(?:_[A-Z0-9]+)?$/i.test(name))continue;
    for(const domain of ["","; Domain="+location.hostname,"; Domain=pileheads.com"]){
      document.cookie=name+"=; Max-Age=0; Path=/; SameSite=Lax"+domain;
    }
  }
}

const AnalyticsSettingsContext=createContext<{available:boolean;open:()=>void}>({available:false,open:()=>{}});
export function AnalyticsPreferences({className="ga4-settings"}:{className?:string}){
  const {available,open}=useContext(AnalyticsSettingsContext);
  if(!available)return null;
  return <button type="button" className={className} onClick={open} aria-haspopup="dialog">Analytics preferences</button>;
}

export default function GoogleAnalytics({children}:{children:ReactNode}){
  const path=usePathname()??"";
  const [ready,setReady]=useState(false);
  const [choice,setChoice]=useState<Choice|null>(null);
  const [settings,setSettings]=useState(false);
  const [banner,setBanner]=useState<"prompt"|"quiet">("prompt");
  const [aggregate,setAggregate]=useState(false);
  const aggregateLast=useRef("");
  const previous=useRef("");
  const last=useRef("");
  const publicPage=Core.pageFor(path)!==null;
  useEffect(()=>{
    if(!Core.isProductionHost(location.hostname))return;
    disable();
    let live=true;
    try{const stored=localStorage.getItem(KEY);if(stored==="granted"||stored==="denied")setChoice(stored);}catch{}
    void analyticsPolicy().then(policy=>{if(live){setBanner(policy.banner);setAggregate(policy.aggregate);setReady(true);}});
    function sync(e:StorageEvent){
      if(e.key!==KEY&&e.key!==null)return;
      const next=e.newValue==="granted"?"granted":e.newValue==="denied"?"denied":null;
      if(next!=="granted"){disable();tag().gtag?.("consent","update",{analytics_storage:"denied",...denyAds});clearAnalyticsCookies();}
      setChoice(next);
    }
    window.addEventListener("storage",sync);
    return()=>{live=false;window.removeEventListener("storage",sync);disable();};
  },[]);
  useEffect(()=>{
    if(!ready||!ENABLED)return;
    const page=Core.pageFor(path,location.search);
    if(choice!=="granted"||analyticsRejected()||!page){disable();last.current="";previous.current="";return;}
    if(last.current===page.page_location){tag()[`ga-disable-${ID}`]=false;return;}
    const referrer=previous.current||Core.safeReferrer(document.referrer);
    enable(page,referrer);
    tag().gtag?.("set",{...page,page_referrer:referrer});
    tag().gtag?.("event","page_view",{...page,page_referrer:referrer,send_to:ID});
    previous.current=page.page_location.split("?")[0];
    last.current=page.page_location;
    return()=>{disable();};
  },[ready,choice,path]);
  const landingLast=useRef("");
  useEffect(()=>{
    // Funnel events on pages excluded from GA page views: initialise gtag
    // with a sanitised, query-free page location and send only
    // closed-category events. Never initialise on a URL carrying a room
    // code or token; those private routes stay GA-free entirely.
    if(!ready||!ENABLED||choice!=="granted"||analyticsRejected())return;
    const normalized=path.replace(/\/+$/,"")||"/";
    const landingPage=normalized==="/play"?"play":normalized==="/shop"?"shop":normalized==="/"?"home":normalized==="/deck"?"deck":null;
    const eventPage=["/play","/shop","/deck-updates"].includes(normalized);
    const sensitiveUrl=/[?&#](room|confirm|token|code)=/.test(location.search+location.hash);
    if(eventPage&&!sensitiveUrl)enable({page_title:"PILEHEADS",page_location:"https://pileheads.com"+normalized},"");
    if(!landingPage||landingLast.current===normalized+location.search)return;
    landingLast.current=normalized+location.search;
    const channel=arrivalChannel();
    trackGa4("funnel_landing",{source_channel:channel,landing_page:landingPage});
    if(channel==="referral_room")trackGa4("invite_landing",{source_channel:"referral_room"});
  },[ready,choice,path]);
  useEffect(()=>{
    if(!ready||!ENABLED||choice!=="granted"||!publicPage||analyticsRejected())return;
    function click(event:MouseEvent){
      const target=event.target;
      const a=target instanceof Element?target.closest("a[href]"):null;
      if(!a)return;
      const u=new URL(a.getAttribute("href")||"",location.href);
      if(u.origin!==location.origin||!["/play","/quick-play"].includes(u.pathname.replace(/\/+$/,"")))return;
      if(tag()[`ga-disable-${ID}`])return;
      tag().gtag?.("event","play_cta_click",{send_to:ID});
    }
    document.addEventListener("click",click,true);
    return()=>document.removeEventListener("click",click,true);
  },[ready,choice,publicPage]);
  useEffect(()=>{
    if(!ready||aggregateLast.current===path)return;
    aggregateLast.current=path;
    const metric=pageMetric(path);if(metric)void recordAggregate(metric);
  },[ready,path]);
  function choose(next:Choice){
    if(next==="denied"){
      disable();
      tag().gtag?.("consent","update",{analytics_storage:"denied",...denyAds});
      clearAnalyticsCookies();
    }
    try{localStorage.setItem(KEY,next);}catch{}
    setChoice(next);setSettings(false);
  }
  const available=ready&&(ENABLED||aggregate);
  const normalizedPath=path.replace(/\/+$/,"")||"/";
  const inlineFooter=!["/","/stack","/play"].includes(normalizedPath);
  const manualPanel=useRef<HTMLElement>(null);
  useEffect(()=>{setSettings(false);},[path]);
  useEffect(()=>{
    if(!settings)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    manualPanel.current?.focus();
    function escape(event:KeyboardEvent){if(event.key==="Escape"){event.preventDefault();setSettings(false);}}
    document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("keydown",escape);if(previous?.isConnected)previous.focus({preventScroll:true});};
  },[settings]);
  const prompt=available&&publicPage&&ENABLED&&choice===null&&banner==="prompt"&&!analyticsRejected();
  return <AnalyticsSettingsContext.Provider value={{available,open:()=>setSettings(true)}}>
    {children}
    {available&&inlineFooter&&<footer className="ga4-footer"><AnalyticsPreferences/></footer>}
    {available&&(prompt||settings)&&<aside aria-label="Analytics privacy" className="ga4-privacy">
    {publicPage?<section className="ga4-panel" ref={manualPanel} tabIndex={settings?-1:undefined} role={settings?"dialog":undefined} aria-label={settings?"Analytics preferences":undefined}>
      <strong>Optional website analytics</strong>
      {ENABLED&&<p>Allow Google Analytics cookies to measure visits and play links. Google receives usage and device information. Playing does not require consent. Advertising tracking is off.</p>}
      {aggregate&&<p>We also count selected page visits and game events without storing individual events or tracking IDs. Reject analytics to stop these counts on this browser.</p>}
      <a href={PRIVACY} target="_blank" rel="noreferrer">Privacy notice</a>
      <div className="ga4-actions">
        <button type="button" onClick={()=>choose("denied")}>Reject analytics</button>
        {ENABLED&&!((navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl===true)&&<button type="button" onClick={()=>choose("granted")}>Allow analytics</button>}
        {settings&&<button type="button" onClick={()=>setSettings(false)}>Close</button>}
      </div>
    </section>:<section className="ga4-panel" ref={manualPanel} tabIndex={-1} role="dialog" aria-label="Analytics preferences"><p>Analytics is paused on this page.</p><a href={PRIVACY} target="_blank" rel="noreferrer">Privacy notice</a><div className="ga4-actions"><button type="button" onClick={()=>choose("denied")}>Reject analytics</button><button type="button" onClick={()=>setSettings(false)}>Close</button></div></section>}
  </aside>}
  </AnalyticsSettingsContext.Provider>;
}
