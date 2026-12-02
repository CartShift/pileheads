"use client";
import {useEffect, useRef, type ReactNode} from "react";

/** Presentation only: keep room/engine callbacks in GameTable. Native disclosure
 * supports keyboard and touch, with Escape and focus return. */
export function ArenaMenu({children}:{children:ReactNode}){
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const dismiss=(event:PointerEvent)=>{const menu=ref.current;if(menu?.open&&event.target instanceof Node&&!menu.contains(event.target))menu.open=false;};
  document.addEventListener("pointerdown",dismiss);
  return ()=>document.removeEventListener("pointerdown",dismiss);
 },[]);
 return <details ref={ref} className="arena-menu" onKeyDown={event=>{
  if(event.key==="Escape"&&ref.current?.open){event.preventDefault();event.stopPropagation();ref.current.open=false;ref.current.querySelector("summary")?.focus();}
 }}><summary aria-label="Game menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg></summary>
 <div className="arena-menu-sheet" onClick={event=>{
  if((event.target as HTMLElement).closest("button")&&ref.current){ref.current.open=false;ref.current.querySelector("summary")?.focus();}
 }}>{children}</div></details>;
}
export function ArenaSurface({children,theme,seatCount}:{children:ReactNode;theme:string;seatCount:number}){
 return <div className={`tabletop arena-surface theme-${theme}`} role="region" aria-label="PILEHEADS card game" data-arena-seats={seatCount}>
  <div className="table-texture" aria-hidden="true"/>
  <div className="arena-stage-light" aria-hidden="true"/>
  <svg className="arena-engraving" viewBox="0 0 1000 760" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="arena-ink-grain" width="23" height="19" patternUnits="userSpaceOnUse"><path d="M2 5l3-1m11 10 4-2M9 17l2-1" stroke="#f8d7a2" strokeWidth="1" opacity=".16"/><circle cx="18" cy="3" r=".8" fill="#2d1818" opacity=".3"/></pattern>
      <pattern id="arena-wood-etch" width="130" height="37" patternUnits="userSpaceOnUse"><path d="M-5 7Q28-2 57 7T135 7M-5 17Q30 8 61 19T135 17M-5 28Q24 21 51 27T135 29" fill="none" stroke="#42281b" strokeWidth="1.5" opacity=".45"/></pattern>
      <linearGradient id="arena-rim-ink" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#e3b678"/><stop offset=".48" stopColor="#a97243"/><stop offset="1" stopColor="#70432c"/></linearGradient>
    </defs>
    <rect x="3" y="3" width="994" height="754" rx="76" fill="none" stroke="#2a211b" strokeWidth="5"/>
    <rect x="12" y="12" width="976" height="736" rx="68" fill="none" stroke="url(#arena-rim-ink)" strokeWidth="15"/>
    <rect x="12" y="12" width="976" height="736" rx="68" fill="none" stroke="url(#arena-wood-etch)" strokeWidth="12"/>
    <rect x="25" y="25" width="950" height="710" rx="58" fill="url(#arena-ink-grain)" stroke="#d7a65d" strokeWidth="1.6" opacity=".72"/>
    <g fill="none" stroke="#efc68b" strokeWidth="2" opacity=".38">
      <path d="M55 92q0-37 37-37h84m648 0h84q37 0 37 37M55 668q0 37 37 37h84m648 0h84q37 0 37-37"/>
      <path d="M83 117l-12-15 12-15 12 15zM917 117l-12-15 12-15 12 15zM83 673l-12-15 12-15 12 15zM917 673l-12-15 12-15 12 15z"/>
    </g>
    <g stroke="#efc68b" fill="none" strokeLinecap="round" opacity=".24" strokeWidth="2"><path d="M48 180q20-18 40 0m-35 7q15-13 30 0M952 180q-20-18-40 0m35 7q-15-13-30 0M48 580q20 18 40 0m-35-7q15 13 30 0M952 580q-20 18-40 0m35-7q-15 13-30 0"/><path d="M64 380l12-16 12 16-12 16zM912 380l12-16 12 16-12 16zM76 353v-12m0 78v-12m848-54v-12m0 78v-12"/></g>
    <g transform="translate(500 345)" fill="none" stroke="#eac98b" strokeWidth="2.4" opacity=".12"><circle r="104"/><circle r="96" strokeDasharray="2 7"/><path d="M-53-27l29 19L0-44 24-8l29-19-11 60h-84zM-41 22h82"/><path d="M-66 45h132"/></g>
  </svg>
  {children}
 </div>;
}
