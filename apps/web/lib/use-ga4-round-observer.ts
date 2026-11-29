"use client";
import {useEffect,useRef,type RefObject} from "react";
import type {useGameAnalytics} from "./use-game-analytics";
type Sample={key:string;scope:string|null;phase:string;drill:boolean};
type Mode="home"|"local"|"online";
type Observer=object;
type RoundEvent="first_started"|"first_completed"|"rematch_started";
const Core=require("./funnel-observer.cjs") as {createObserver:()=>Observer;observe:(o:Observer,s:Sample)=>RoundEvent[];requestRematch:(o:Observer,key:string,scope:string)=>void};
const Game=require("./ga4-gameplay.cjs") as {roundEvents:Record<RoundEvent,"game_start"|"game_complete"|"rematch_start">};
export function useGa4RoundObserver(sample:Sample,mode:Mode,analytics:ReturnType<typeof useGameAnalytics>,autoStart:RefObject<string|null>){
  const observer=useRef<Observer>(Core.createObserver());
  const {key,scope,phase,drill}=sample;
  const {active,emit}=analytics;
  useEffect(()=>{
    if(!active){observer.current=Core.createObserver();autoStart.current=null;return;}
    if(mode!=="local"&&mode!=="online"){Core.observe(observer.current,{key,scope,phase,drill});return;}
    if(mode==="local"&&autoStart.current===key&&phase==="play"&&!drill){
      // An explicitly started quick bot game skips the visible setup phase.
      Core.observe(observer.current,{key,scope,phase:"setup",drill:false});
      autoStart.current=null;
    }
    for(const event of Core.observe(observer.current,{key,scope,phase,drill}))emit(Game.roundEvents[event],mode);
  },[active,mode,key,scope,phase,drill,emit,autoStart]);
  return {requestRematch:()=>{if(active&&scope&&!drill&&phase==="over")Core.requestRematch(observer.current,key,scope);}};
}
