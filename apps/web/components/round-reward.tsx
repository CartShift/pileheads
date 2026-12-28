"use client";
import {useEffect,useState} from "react";
import styles from "./round-reward.module.css";
type Reward={version:1;xpEarned:10;totalXP:number;level:number;leveledUp:boolean;unlocked:string[]};
function valid(r:Reward):boolean{return !!r&&r.version===1&&r.xpEarned===10&&Number.isSafeInteger(r.totalXP)&&r.totalXP>=10&&r.totalXP%10===0&&Number.isSafeInteger(r.level)&&r.level===Math.floor(r.totalXP/100)+1&&typeof r.leveledUp==="boolean"&&Array.isArray(r.unlocked)&&r.unlocked.length<=4&&r.unlocked.every(n=>typeof n==="string"&&n.length<=64)}
export default function RoundReward({code,round,token}:{code:string;round:number;token:string}){
 const [reward,setReward]=useState<Reward|null>(null);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  const timer=setTimeout(()=>controller.abort(),10000);
  setReward(null);
  void (async()=>{try{
   const response=await fetch("/api/pilehead",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({action:"history-status",code,round}),signal:controller.signal});
   if(!response.ok)return;
   const result=await response.json();
   if(active&&!controller.signal.aborted&&result?.ok===true&&result.signedIn===true&&result.linked===true&&result.progressionSelected===true&&valid(result.roundReward))setReward(result.roundReward);
  }catch{/* A missing receipt is not a zero award. Keep the recap usable. */}finally{clearTimeout(timer)}})();
  return()=>{active=false;controller.abort();clearTimeout(timer)};
 },[code,round,token]);
 if(!reward)return null;
 return <section className={styles.reward} aria-label="Round reward" aria-live="polite">
  <div className={styles.xp}><strong>+{reward.xpEarned} XP</strong><span>Friends-table XP · XP level {reward.level}</span></div>
  {reward.leveledUp&&<strong className={styles.unlock}>XP level up!</strong>}
  {reward.unlocked.map(name=><div className={styles.unlock} key={name}><span aria-hidden="true">★ </span>Trophy unlocked: <strong>{name}</strong></div>)}
  <small>{reward.totalXP.toLocaleString()} total XP after this round</small>
 </section>;
}
