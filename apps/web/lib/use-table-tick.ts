"use client";
import {useEffect,useRef} from "react";
import {requestRoom,type Room} from "./room";
/** Quick Play tables have no background worker. The server says when something is
 * due; this browser asks it to look then. The server alone decides what happens. */
export function useTableTick(room:Room|null,token:()=>string|null,apply:(room:Room)=>void,moved:()=>void){
  const latest=useRef({token,apply,moved});
  useEffect(()=>{latest.current={token,apply,moved}});
  const code=room?.game.smart?room.code:null,revision=room?.revision;
  const due=room?.game.smart?.tickInMs??null;
  const first=useRef(due);first.current=due;
  useEffect(()=>{
    if(!code||first.current===null)return;
    let timer:ReturnType<typeof setTimeout>,stopped=false,failures=0;
    const wait=(ms:number)=>{timer=setTimeout(look,ms)};
    const look=async()=>{
      const key=latest.current.token();
      if(!key||stopped)return;
      try{
        const next=await requestRoom({action:"advance",code},key);
        if(stopped)return;
        failures=0;
        if(next.revision!==revision){latest.current.apply(next);latest.current.moved()}
        else if(next.game.smart?.tickInMs!=null)wait(Math.max(250,next.game.smart.tickInMs));
      }catch{if(!stopped)wait(Math.min(15000,2000*2**failures++))}
    };
    wait(first.current);
    return()=>{stopped=true;clearTimeout(timer)};
  },[code,revision]);
}
