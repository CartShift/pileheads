"use client";
import {useEffect,useRef,useState} from "react";
export type ExtendedStats={games:number;higher:number;duels:number;duelWins:number;groupGames:number;groupHigher:number;streak:number;recent:("W"|"L")[]};
export type Rival={id:string;name:string;stats:ExtendedStats;challenge:string|null;outgoing:boolean;roundResult?:{higher:boolean;players:number}};
export type Reply={ok:true;active?:boolean;optedIn?:boolean;automatic?:boolean;stats?:ExtendedStats|null;rivals?:Rival[]};
function validStats(value:unknown):value is ExtendedStats{
 if(!value||typeof value!=="object")return false;
 const s=value as ExtendedStats;
 return [s.games,s.higher,s.duels,s.duelWins,s.groupGames,s.groupHigher].every(n=>Number.isSafeInteger(n)&&n>=0)
  &&s.duels+s.groupGames===s.games&&s.duelWins<=s.duels&&s.groupHigher<=s.groupGames
  &&s.duelWins+s.groupHigher===s.higher&&Number.isSafeInteger(s.streak)&&Math.abs(s.streak)<=s.games
  &&Array.isArray(s.recent)&&s.recent.length===Math.min(s.games,5)&&s.recent.every(v=>v==="W"||v==="L");
}
function validReply(action:string,value:unknown):value is Reply{
 if(!value||typeof value!=="object")return false;
 const data=value as Reply;
 if(data.ok!==true)return false;
 if(data.stats!=null&&!validStats(data.stats))return false;
 if(action==="status"&&data.active===true&&!validStats(data.stats))return false;
 if(action==="list"||action==="round")return Array.isArray(data.rivals)&&data.rivals.length<=50&&data.rivals.every(r=>!!r&&typeof r.id==="string"&&typeof r.name==="string"&&validStats(r.stats));
 return true;
}
export async function extendedRequest(action:string,fields:Record<string,unknown>,signal:AbortSignal):Promise<Reply>{
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal.aborted)abort();else signal.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(abort,10000);
 try{
  const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"rivalry-extended-"+action,...fields}),signal:controller.signal});
  const data=await res.json();if(!res.ok||!validReply(action,data))throw Error("unavailable");return data;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",abort)}
}
export function useExtendedRequest(){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef<AbortController|null>(null),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;lock.current?.abort();lock.current=null}},[]);
 async function run(action:string,fields:Record<string,unknown>,onResult:(data:Reply)=>void){
  if(lock.current)return;
  const controller=new AbortController();lock.current=controller;setBusy(true);setError("");
  try{const data=await extendedRequest(action,fields,controller.signal);if(mounted.current&&lock.current===controller&&!controller.signal.aborted)onResult(data)}
  catch{if(mounted.current&&lock.current===controller&&!controller.signal.aborted)setError("Could not confirm the action. Refresh before trying again.")}
  finally{if(lock.current===controller){lock.current=null;if(mounted.current)setBusy(false)}}
 }
 return {busy,error,run};
}
