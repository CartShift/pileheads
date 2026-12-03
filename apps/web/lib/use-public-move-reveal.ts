"use client";

import {useLayoutEffect, useRef, useState} from "react";
import type {Card, Event} from "./engine";

const ACTIONS = ["reset","ghost","under","skip","burn","dump"] as const;
const REVEAL_MS = 650;
const FINAL_MS = 950;
const FINAL_BURN_MS = 1300;
type Beat = {key:string;move:number;burn:boolean;final:boolean;cards:Card[]};
type Frame = {key:string;move:number;phase:string;pile:Card[]};

function publicFace(event:Event):Card|null {
  // Only the committed PUBLIC event face is used. No hidden hand IDs.
  const id = -(event.move ?? 0)-1;
  const action = ACTIONS.find(value=>value===event.action);
  if(action)return {id,kind:"action",action};
  if(typeof event.rank==="number"&&Number.isInteger(event.rank)&&event.rank>=1&&event.rank<=10)
    return {id,kind:"number",rank:event.rank};
  return null;
}

export function usePublicMoveReveal(key:string, move:number, phase:string, pile:Card[], events:Event[]) {
  const cursor=useRef<Frame>({key,move,phase,pile});
  const [beat,setBeat]=useState<Beat|null>(null);
  const [revealing,setRevealing]=useState(false);
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
  function clearTimers(){for(const timer of timers.current)clearTimeout(timer);timers.current=[];}
  useLayoutEffect(()=>{
    const before=cursor.current;
    cursor.current={key,move,phase,pile};
    if(before.key!==key||move<before.move||!["play","over"].includes(phase)){
      clearTimers();setBeat(null);setRevealing(false);return;
    }
    if(move<=before.move)return;
    clearTimers();setBeat(null);setRevealing(false);
    const event=events.findLast(e=>e.move===move);
    if(!event||!["play","slam","followup"].includes(event.type))return;
    const burn=event.burned===true, final=phase==="over"&&before.phase==="play";
    if(!burn&&!final)return;
    const face=publicFace(event);
    if(!face)return;
    const transient=burn||event.action==="dump";
    const cards=transient?[...(before.move===move-1?before.pile:[]),...Array.from({length:Math.min(4,Math.max(1,event.count??1))},(_,i)=>({...face,id:face.id*8-i}))]:[];
    setBeat({key,move,burn,final,cards});
    setRevealing(transient);
    if(transient)timers.current.push(setTimeout(()=>setRevealing(false),REVEAL_MS));
    timers.current.push(setTimeout(()=>setBeat(null),final?(burn?FINAL_BURN_MS:FINAL_MS):REVEAL_MS));
  },[key,move,phase,pile,events]);
  useLayoutEffect(()=>()=>clearTimers(),[]);
  const current=beat?.key===key&&beat.move===move?beat:null;
  return {
    revealCards:current&&revealing&&current.cards.length?current.cards:null,
    delayBurn:!!(current?.burn&&revealing),
    delayResult:!!current?.final,
    lockMove:!!(current?.burn&&revealing)
  };
}
