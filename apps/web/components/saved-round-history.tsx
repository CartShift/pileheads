"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ProfileLoading} from "./profile-hq-controls";
type SavedRound={playedAt:string;round:number;players:number;humans:number;place:number;rulesVersion:string;endgameRule:"classic"|"final-duel";roundLimit:3|5|10|null};
type History={available:boolean;rounds:SavedRound[]};
function validRound(r:SavedRound){
 return !!r&&typeof r.playedAt==="string"&&Number.isFinite(Date.parse(r.playedAt))&&Number.isInteger(r.round)&&r.round>=1&&Number.isInteger(r.players)&&r.players>=2&&r.players<=5&&Number.isInteger(r.humans)&&r.humans>=1&&r.humans<=r.players&&Number.isInteger(r.place)&&r.place>=1&&r.place<=r.players&&(r.endgameRule==="classic"||r.endgameRule==="final-duel")&&[null,3,5,10].includes(r.roundLimit)&&typeof r.rulesVersion==="string";
}
export default function SavedRoundHistory(){
 const [data,setData]=useState<History|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[filter,setFilter]=useState<"all"|"first"|"last">("all");
 useEffect(()=>{
  const controller=new AbortController();
  let active=true;
  const timer=setTimeout(()=>controller.abort(),10000);
  setData(null);setError(false);
  void (async()=>{
   try{
    const response=await fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"history"}),signal:controller.signal});
    if(!response.ok)throw Error("history unavailable");
    const result=await response.json();
    if(typeof result?.available!=="boolean"||!Array.isArray(result.rounds)||result.rounds.length>50||!result.rounds.every(validRound))throw Error("invalid history");
    if(active)setData(result);
   }catch{if(active)setError(true)}finally{clearTimeout(timer)}
  })();
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[retry]);
 if(data&&!data.available)return <section className="saved-round-history hq-panel hq-history" id="hq-history" tabIndex={-1} aria-label="Saved round history"><div className="hq-label">03 / PRIVATE HISTORY</div><h3>Recent saved rounds</h3><p role="status">Private round history is not available yet.</p></section>;
 const rounds=data?.rounds??[],wins=rounds.filter(r=>r.place===1).length,losses=rounds.filter(r=>r.place===r.players).length;
 const visible=rounds.filter(r=>filter==="all"||(filter==="first"?r.place===1:r.place===r.players));
 const now=Date.now(),recent=rounds.filter(r=>{const time=Date.parse(r.playedAt);return time>=now-7*86400000&&time<=now}).length,goal=Math.min(3,recent);
 return <section className="saved-round-history hq-panel hq-history" id="hq-history" tabIndex={-1} aria-label="Saved round history">
  <div className="hq-label">03 / PRIVATE HISTORY</div><h3>Recent saved rounds</h3>
  {error?<p role="alert">Could not load your history. <button className="learn-button" type="button" onClick={()=>setRetry(x=>x+1)}>Retry history</button></p>:!data?<ProfileLoading label="Loading saved rounds…"/>:<>
   <p>Up to 50 completed rounds from the last 90 days. Only rounds you selected before play appear here, including casual matches with bots. This is not a lifetime or ranked record.</p>
   <div className="hq-next-goal"><div className="hq-label">YOUR CASUAL CHALLENGE</div><strong>Three rounds in seven days</strong><p>{goal===3?"Challenge complete. Play again whenever you want.":`${goal}/3 saved rounds in the last seven days.`}</p><div className="hq-goal-track" aria-hidden="true"><span style={{width:goal/3*100+"%"}}/></div><small>Based on your recent saved rounds and device clock. No streaks, bonus XP or penalties.</small></div>
   {rounds.length===0?<div className="hq-empty"><span aria-hidden="true">♠</span><strong>No saved rounds yet.</strong><p>In an online room, open Settings and choose Save this round before the game starts.</p><Link className="hq-secondary" href="/play#private-table">Choose a table →</Link></div>:<>
    <div className="history-summary"><div><strong>{rounds.length}</strong><small>Saved</small></div><div><strong>{wins}</strong><small>First out</small></div><div><strong>{losses}</strong><small>Pilehead</small></div></div>
    <div className="hq-next-goal"><div className="hq-label">RECENT PERFORMANCE</div><div className="hq-stat-row"><div><strong>{Math.round(wins/rounds.length*100)}%</strong><small>First-out rate</small></div><div><strong>{Math.round(losses/rounds.length*100)}%</strong><small>Pilehead rate</small></div><div><strong>{rounds.filter(r=>r.humans===r.players).length}</strong><small>All-human rounds</small></div></div><small>Based only on these {rounds.length} saved rounds, not all games or a competitive rating.</small></div>
    <div className="hq-filters" role="group" aria-label="Filter saved rounds">{(["all","first","last"] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==="all"?"All rounds":f==="first"?"First out":"Pilehead"}</button>)}</div>
    {!visible.length&&<p role="status">No rounds match this filter.</p>}
    <ol className="history-round-list">{visible.map((r,i)=><li key={i} data-result={r.place===1?"first":r.place===r.players?"last":"middle"}>
     <div><strong>{r.place===1?"First out":r.place===r.players?"Pilehead":`Place ${r.place} of ${r.players}`}</strong><small>{new Date(r.playedAt).toLocaleDateString()} · {r.roundLimit?`Tournament round ${r.round}/${r.roundLimit}`:`Round ${r.round}`}</small></div>
     <div><strong>{r.place}/{r.players}</strong><small>{r.humans} human{r.humans===1?"":"s"} · {r.players-r.humans} bot{r.players-r.humans===1?"":"s"}</small></div>
    </li>)}</ol>
   </>}
  </>}
 </section>;
}
