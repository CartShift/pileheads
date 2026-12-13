"use client";
import {useState} from "react";

type Achievement={id:string;name:string;rounds:number;unlocked:boolean};
type Filter="all"|"unlocked"|"locked";
const FILTERS:ReadonlyArray<{id:Filter;label:string}>=[
 {id:"all",label:"All"},{id:"unlocked",label:"Unlocked"},{id:"locked",label:"To earn"}
];
const MARKS:Record<string,string>={"first-stack":"I","regular":"II","veteran":"III","century":"IV"};
export default function AchievementCollection({achievements,rewardedRounds}:{achievements:Achievement[];rewardedRounds:number}){
 "use memo";
 const [filter,setFilter]=useState<Filter>("all");
 const unlocked=achievements.filter(a=>a.unlocked).length;
 const next=achievements.filter(a=>!a.unlocked).sort((a,b)=>a.rounds-b.rounds)[0];
 const visible=achievements.filter(a=>filter==="all"||(filter==="unlocked"?a.unlocked:!a.unlocked));
 return <section className="hq-collection" aria-label="Achievement collection">
  <div className="hq-achievement-header"><h4>Achievements</h4><span>{unlocked} / {achievements.length}</span></div>
  <p className="hq-collection-intro">Your table trophies. Earn them at your own pace.</p>
  <div className="hq-collection-filters" role="group" aria-label="Filter achievements">
   {FILTERS.map(f=><button type="button" key={f.id} aria-pressed={filter===f.id} onClick={()=>setFilter(f.id)}>{f.label}</button>)}
  </div>
  {visible.length===0?<p className="hq-collection-empty" role="status">{filter==="unlocked"?"Your first trophy is waiting to be earned.":"You have collected every current trophy."}</p>:
  <ul className="achievement-list hq-trophy-grid">{visible.map(a=>{
   const current=Math.max(0,Math.min(rewardedRounds,a.rounds));
   const upcoming=next?.id===a.id;
   const percentage=a.rounds>0?Math.min(100,current/a.rounds*100):0;
   return <li key={a.id} data-unlocked={a.unlocked} data-next={upcoming}>
    <span className="hq-trophy-medal" aria-hidden="true"><span>{Object.prototype.hasOwnProperty.call(MARKS,a.id)?MARKS[a.id]:"•"}</span></span>
    <strong>{a.name}</strong>
    <small>{a.unlocked?"Unlocked":upcoming?"Next trophy":"Not yet unlocked"}</small>
    <div className="hq-trophy-track" aria-hidden="true"><span style={{width:percentage+"%"}}/></div>
    <small>{current} / {a.rounds} rewarded rounds</small>
   </li>;
  })}</ul>}
 </section>;
}
