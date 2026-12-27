"use client";
import {useEffect,useRef,type ReactNode} from "react";

/** Gives the title scene depth: layers read --drift-x and --drift-y (-1 to 1)
 * and move by their own distance. Mouse only, one write per frame, and off
 * while scene motion is paused or reduced. */
export default function HeroParallax({className,children}:{className:string;children:ReactNode}){
  const stage=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=stage.current;
    if(!el||!matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)").matches)return;
    let frame=0,x=0,y=0;
    const write=()=>{frame=0;el.style.setProperty("--drift-x",x.toFixed(3));el.style.setProperty("--drift-y",y.toFixed(3));};
    const queue=()=>{if(!frame)frame=requestAnimationFrame(write);};
    const move=(event:PointerEvent)=>{
      if(event.pointerType!=="mouse"||el.querySelector("[data-motion-pause]:checked"))return;
      const box=el.getBoundingClientRect();
      x=((event.clientX-box.left)/box.width-.5)*2;y=((event.clientY-box.top)/box.height-.5)*2;queue();
    };
    const rest=()=>{x=0;y=0;queue();};
    el.addEventListener("pointermove",move);el.addEventListener("pointerleave",rest);
    return()=>{cancelAnimationFrame(frame);el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",rest);};
  },[]);
  return <div className={className} ref={stage} data-testid="pile-city-stage">{children}</div>;
}
