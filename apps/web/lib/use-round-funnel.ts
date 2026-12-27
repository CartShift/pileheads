"use client";
import {useEffect,useRef,useState} from "react";
import {useFunnel,type FunnelEvent} from "../components/funnel-provider";
import {recordAggregate,type AggregateChannel} from "./aggregate-client";
import {arrivalChannel} from "./ga4-events";
type Sample={key:string;scope:string|null;phase:string;drill:boolean;fresh?:boolean};
const Core=require("./funnel-observer.cjs") as {createObserver:()=>object;observe:(s:object,v:Sample)=>FunnelEvent[];requestRematch:(s:object,key:string,scope:string)=>void};
function firstVisit(stage:string){
  try{const key="pileheads-visit-stage-"+stage;if(sessionStorage.getItem(key))return false;sessionStorage.setItem(key,"1");return true;}catch{return false;}
}
const PROGRESS_KEY="pileheads-round-progress-v2";
type Progress={key:string;started:boolean;completed:boolean;channel?:AggregateChannel};
function progress(key:string):Progress{
  try {
    const value=JSON.parse(sessionStorage.getItem(PROGRESS_KEY)||"null");
    if(value?.key===key)return {key,started:value.started===true,completed:value.completed===true,channel:["instagram","facebook","reddit","tiktok","youtube","itch","direct","referral_room","other"].includes(value.channel)?value.channel:undefined};
  }catch{}
  return {key,started:false,completed:false};
}
function save(value:Progress){try{sessionStorage.setItem(PROGRESS_KEY,JSON.stringify(value));}catch{}}
export function useRoundFunnel({key,scope,phase,drill,fresh}:Sample & {mode?:string;result?:string;myMove?:boolean}){
  const funnel=useFunnel();
  const tracker=useRef<{session:string|null;observer:object}>({session:null,observer:Core.createObserver()});
  const aggregateObserver=useRef<object>(Core.createObserver());
  const progressRef=useRef<Progress|null>(null);
  const [firstCompletedKey,setFirstCompletedKey]=useState<string|null>(null);
  useEffect(()=>{
    if(!scope||drill||phase==="home")return;
    if(progressRef.current?.key!==key)progressRef.current=progress(key);
    const current=progressRef.current;
    const events=Core.observe(aggregateObserver.current,{key,scope,phase,drill,fresh});
    if(events.includes("first_started")&&!current.started){
      current.started=true;current.channel=arrivalChannel();save(current);
      void recordAggregate("game_started",current.channel);
      if(firstVisit("start"))void recordAggregate("game_first_started",current.channel);
      if(events.includes("rematch_started"))void recordAggregate("rematch_started",current.channel);
    }
    if(phase==="over"){
      if(current.started&&!current.completed){
        current.completed=true;save(current);
        void recordAggregate("game_completed",current.channel??arrivalChannel());
        if(firstVisit("complete"))void recordAggregate("game_first_completed",current.channel??arrivalChannel());
      }
      // Capture is a product action, not conditional on analytics consent
      // or whether a prior start was measurable (e.g. restored results).
      let captureKey=key;
      try{
        const storageKey="pileheads-first-result-round-v2";
        captureKey=sessionStorage.getItem(storageKey)||key;
        sessionStorage.setItem(storageKey,captureKey);
      }catch{}
      setFirstCompletedKey(previous=>previous??captureKey);
    }
  },[key,scope,phase,drill,fresh]);
  const {sessionId,emit}=funnel;
  useEffect(()=>{
    if(tracker.current.session!==sessionId)tracker.current={session:sessionId,observer:Core.createObserver()};
    if(!sessionId)return;
    for(const event of Core.observe(tracker.current.observer,{key,scope,phase,drill,fresh}))emit(event);
  },[sessionId,key,scope,phase,drill,fresh,emit]);
  return {
    firstCompletedKey,
    roundChannel:progressRef.current?.key===key?progressRef.current.channel:undefined,
    requestRematch:()=>{if(scope&&!drill&&phase==="over"){
      Core.requestRematch(aggregateObserver.current,key,scope);
      if(sessionId)Core.requestRematch(tracker.current.observer,key,scope);
    }},
  };
}
