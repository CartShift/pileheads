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

function nextBeat(before:Frame,key:string,move:number,phase:string,events:Event[]):Beat|null {
  if(before.key!==key||move<=before.move||!["play","over"].includes(phase))return null;
  const event=events.findLast(e=>e.move===move);
  if(!event||!["play","slam","followup"].includes(event.type))return null;
  const burn=event.burned===true, final=phase==="over"&&before.phase==="play";
  if(!burn&&!final)return null;
  const face=publicFace(event);
  if(!face)return null;
  const transient=burn||event.action==="dump";
  const cards=transient?[...(before.move===move-1?before.pile:[]),...Array.from({length:Math.min(4,Math.max(1,event.count??1))},(_,i)=>({...face,id:face.id*8-i}))]:[];
  return {key,move,burn,final,cards};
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
    const next=nextBeat(before,key,move,phase,events);
    if(!next)return;
    setBeat(next);
    setRevealing(next.cards.length>0);
    if(next.cards.length)timers.current.push(setTimeout(()=>setRevealing(false),REVEAL_MS));
    timers.current.push(setTimeout(()=>setBeat(null),next.final?(next.burn?FINAL_BURN_MS:FINAL_MS):REVEAL_MS));
  },[key,move,phase,pile,events]);
  useLayoutEffect(()=>()=>clearTimers(),[]);
  // Derive a newly received beat on the first render, before child effects
  // can start burn effects or mount the finished screen.
  const pending=nextBeat(cursor.current,key,move,phase,events);
  const current=pending??(beat?.key===key&&beat.move===move?beat:null);
  const show=!!pending||revealing;
  return {
    revealCards:current&&show&&current.cards.length?current.cards:null,
    delayBurn:!!(current?.burn&&show),
    delayResult:!!current?.final,
    lockMove:!!(current?.burn&&show)
  };
}
