"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import AchievementCollection from "./achievement-collection";
import {ProfileLoading} from "./profile-hq-controls";
const Identity=require("../lib/device-identity-core.cjs") as {accountTitle:(achievements:Achievement[])=>string};
type Achievement={id:string;name:string;rounds:number;unlocked:boolean};
type Progress={version:1;xp:number;level:number;levelXP:number;nextLevelXP:number;rewardedRounds:number;achievements:Achievement[]};
function valid(p:Progress){return p?.version===1&&Number.isSafeInteger(p.xp)&&p.xp>=0&&Number.isInteger(p.level)&&p.level>=1&&Number.isInteger(p.levelXP)&&p.levelXP>=0&&p.nextLevelXP===100&&p.levelXP<p.nextLevelXP&&Number.isSafeInteger(p.rewardedRounds)&&p.rewardedRounds>=0&&Array.isArray(p.achievements)&&p.achievements.length===4&&p.achievements.every(a=>typeof a.id==="string"&&typeof a.name==="string"&&Number.isInteger(a.rounds)&&typeof a.unlocked==="boolean");}
export default function PlayerProgression(){
 const [data,setData]=useState<Progress|null>(null),[available,setAvailable]=useState<boolean|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  let active=true;
  const timer=setTimeout(()=>controller.abort(),10000);
  setError(false);setAvailable(null);setData(null);
  void (async()=>{try{
   const res=await fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"progression"}),signal:controller.signal});
   if(!res.ok)throw Error("progress unavailable");
   const result=await res.json();
   if(typeof result?.available!=="boolean"||(result.available&&!valid(result.progression)))throw Error("invalid progress");
   if(active){setAvailable(result.available);setData(result.progression)}
  }catch{if(active)setError(true)}finally{clearTimeout(timer)}})();
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[retry]);
 if(available===false)return <section className="player-progression hq-panel hq-progress" id="hq-progress" tabIndex={-1} aria-label="Player progression"><div className="hq-label">02 / PROGRESSION</div><h3>Make your mark.</h3><p role="status">Private progression is not available yet.</p></section>;
 return <section className="player-progression hq-panel hq-progress" id="hq-progress" tabIndex={-1} aria-label="Player progression">
  <div className="hq-label">02 / PROGRESSION</div><h3>Make your mark.</h3>
  {error?<p role="alert">Could not load progression. <button className="learn-button" onClick={()=>setRetry(x=>x+1)}>Retry progress</button></p>:!data?<ProfileLoading label="Loading progression…"/>:<>
   <div className="progress-level"><div className="hq-level"><small>XP LEVEL</small><strong>{data.level}</strong></div><div><strong>{data.xp.toLocaleString()} XP</strong><small>YOUR TOTAL</small></div></div>
   <p><strong>{Identity.accountTitle(data.achievements)}</strong> · Earned account title, not a skill rank.</p>
   <progress aria-label="XP to next level" max={data.nextLevelXP} value={data.levelXP}/><p>{data.nextLevelXP-data.levelXP} XP to level {data.level+1} · {data.rewardedRounds} rewarded rounds</p>
   <div className="hq-next-goal"><div className="hq-label">YOUR NEXT MILESTONE</div>{data.achievements.find(a=>!a.unlocked)?(()=>{const goal=data.achievements.find(a=>!a.unlocked)!;return <><strong>{goal.name}</strong><p>{goal.rounds-data.rewardedRounds} more rewarded rounds to unlock.</p><div className="hq-goal-track" aria-hidden="true"><span style={{width:Math.min(100,data.rewardedRounds/goal.rounds*100)+"%"}}/></div></>})():<><strong>All current achievements unlocked.</strong><p>Keep playing at your own pace.</p></>}<small>10 XP per eligible round · up to 50 XP per UTC day. No streak penalty.</small></div>
   <p>Separate from your player card. Earn XP by choosing <strong>Save round and earn XP</strong> in table Settings before an all-human round. Casual progress, not a ranking.</p>
   <Link href="/play#private-table" className="hq-secondary">Play a round with friends →</Link>
   <AchievementCollection achievements={data.achievements} rewardedRounds={data.rewardedRounds}/>
  </>}
 </section>;
}
