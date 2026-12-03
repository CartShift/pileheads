"use client";
import {useEffect,useRef,useState} from "react";
export type ExtendedStats={games:number;higher:number;duels:number;duelWins:number;groupGames:number;groupHigher:number;streak:number;recent:("W"|"L")[]};
export type Rival={id:string;name:string;stats:ExtendedStats;challenge:string|null;outgoing:boolean;roundResult?:{higher:boolean;players:number}};
export type Reply={ok:true;active?:boolean;optedIn?:boolean;automatic?:boolean;stats?:ExtendedStats|null;rivals?:Rival[]};
export async function extendedRequest(action:string,fields:Record<string,unknown>,signal:AbortSignal):Promise<Reply>{
 const res=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"rivalry-extended-"+action,...fields}),signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
 const data=await res.json();if(!res.ok||data?.ok!==true)throw Error("unavailable");return data as Reply;
}
export function useExtendedRequest(){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef<AbortController|null>(null),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;lock.current?.abort();lock.current=null}},[]);
 async function run(action:string,fields:Record<string,unknown>,onResult:(data:Reply)=>void){
  if(lock.current)return;
  const controller=new AbortController();lock.current=controller;setBusy(true);setError("");
  try{const data=await extendedRequest(action,fields,controller.signal);if(mounted.current&&!controller.signal.aborted)onResult(data)}
  catch{if(mounted.current&&!controller.signal.aborted)setError("Could not confirm the action. Refresh before trying again.")}
  finally{if(lock.current===controller){lock.current=null;if(mounted.current)setBusy(false)}}
 }
 return {busy,error,run};
}
