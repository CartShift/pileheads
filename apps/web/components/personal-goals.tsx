"use client";
import {useState} from "react";
type Round={playedAt:string;players:number;humans:number;place:number};
type Goal={id:string;label:string;target:number;count:number;complete:boolean};
const Core=require("../lib/personal-goals-core.cjs") as {GOALS:{id:string;label:string;target:number}[];challenge:(rounds:Round[],id:string,now:number)=>Goal};
export default function PersonalGoals({rounds}:{rounds:Round[]}){
 const [id,setId]=useState("participation");
 const goal=Core.challenge(rounds,id,Date.now());
 return <section className="hq-next-goal" aria-label="Personal challenges"><div className="hq-label">YOUR CASUAL CHALLENGE</div>
  <label>Choose a personal goal <select value={id} onChange={e=>setId(e.target.value)}>{Core.GOALS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
  <strong>{goal.label}</strong><p role="status">{goal.complete?"Challenge complete. Play again whenever you want.":`${goal.count}/${goal.target} saved rounds in the last seven days.`}</p>
  <div className="hq-goal-track" aria-hidden="true"><span style={{width:goal.count/goal.target*100+"%"}}/></div><small>Based on your recent saved rounds and device clock. No streaks, bonus XP or penalties.</small>
 </section>;
}
