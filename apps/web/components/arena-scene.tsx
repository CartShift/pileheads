"use client";
import {useRef, type ReactNode} from "react";

/** Presentation only: keep room/engine callbacks in GameTable. Native disclosure
 * supports keyboard and touch, with Escape and focus return. */
export function ArenaMenu({children}:{children:ReactNode}){
 const ref=useRef<HTMLDetailsElement>(null);
 return <details ref={ref} className="arena-menu" onKeyDown={event=>{
  if(event.key==="Escape"&&ref.current?.open){event.preventDefault();ref.current.open=false;ref.current.querySelector("summary")?.focus();}
 }}><summary aria-label="Game menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg></summary>
 <div className="arena-menu-sheet" onClick={event=>{
  if((event.target as HTMLElement).closest("button")&&ref.current){ref.current.open=false;ref.current.querySelector("summary")?.focus();}
 }}>{children}</div></details>;
}
export function ArenaSurface({children,theme,seatCount}:{children:ReactNode;theme:string;seatCount:number}){
 return <div className={`tabletop arena-surface theme-${theme}`} role="region" aria-label="PILEHEADS card game" data-arena-seats={seatCount}>
  <div className="table-texture" aria-hidden="true"/>
  <div className="arena-wood" aria-hidden="true"/>
  {children}
 </div>;
}
