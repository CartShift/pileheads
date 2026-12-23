"use client";
import {useEffect,useRef,useState} from "react";
import {useFunnel,type FunnelEvent} from "../components/funnel-provider";
import {recordAggregate} from "./aggregate-client";
import {arrivalChannel,trackGa4} from "./ga4-events";
const Core=require("./funnel-observer.cjs") as {createObserver:()=>object;observe:(s:object,v:Sample)=>FunnelEvent[];requestRematch:(s:object,key:string,scope:string)=>void};
const Capture=require("./capture-core.cjs") as {durationBucket:(ms:number)=>string};
type Sample={key:string;scope:string|null;phase:string;drill:boolean;mode?:string;result?:string;myMove?:boolean};
const FIRST_KEY="pileheads-first-round-v1";
function firstThisVisit(stage:string):boolean{
  try{
    const seen=JSON.parse(sessionStorage.getItem(FIRST_KEY)||"{}");
    if(seen[stage])return false;
    seen[stage]=true;sessionStorage.setItem(FIRST_KEY,JSON.stringify(seen));
    return true;
  }catch{return true;}
}
export function useRoundFunnel(sample:Sample){
  const funnel=useFunnel();
  const tracker=useRef<{session:string|null;observer:object}>({session:null,observer:Core.createObserver()});
  const aggregateObserver=useRef<object>(Core.createObserver());
  const startedAt=useRef<number|null>(null);
  const firstMoveKey=useRef<string|null>(null);
  const [firstCompletedKey,setFirstCompletedKey]=useState<string|null>(null);
  const {key,scope,phase,drill,mode,result,myMove}=sample;
  const gaMode=mode??"bot";
  useEffect(()=>{
    for(const event of Core.observe(aggregateObserver.current,{key,scope,phase,drill})){
      if(event==="first_started"){
        void recordAggregate("game_started",arrivalChannel());
        startedAt.current=Date.now();
        if(firstThisVisit("started"))trackGa4("game_start",{mode:gaMode,source_channel:arrivalChannel()});
      }
      if(event==="first_completed"){
        void recordAggregate("game_completed",arrivalChannel());
        if(firstThisVisit("completed")){
          setFirstCompletedKey(key);
          trackGa4("round_complete",{
            mode:gaMode,
            duration_bucket:Capture.durationBucket(startedAt.current?Date.now()-startedAt.current:-1),
            result:result==="loss"?"loss":result==="first"||result==="escaped"?"win":"other",
          });
        }
      }
      if(event==="rematch_started")trackGa4("rematch_start",{mode:gaMode});
    }
  },[key,scope,phase,drill,gaMode,result]);
  useEffect(()=>{
    if(drill||phase!=="play"||!myMove||firstMoveKey.current===key)return;
    firstMoveKey.current=key;
    if(firstThisVisit("firstMove"))trackGa4("first_move",{mode:gaMode});
  },[key,phase,drill,myMove,gaMode]);
  const {sessionId,emit}=funnel;
  useEffect(()=>{
    if(tracker.current.session!==sessionId)tracker.current={session:sessionId,observer:Core.createObserver()};
    if(!sessionId)return;
    for(const event of Core.observe(tracker.current.observer,{key,scope,phase,drill}))emit(event);
  },[sessionId,key,scope,phase,drill,emit]);
  return {
    firstCompletedKey,
    requestRematch:()=>{if(sessionId&&scope&&!drill&&phase==="over")Core.requestRematch(tracker.current.observer,key,scope);},
  };
}
