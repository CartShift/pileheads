"use strict";
const GOALS=Object.freeze([
 {id:"participation",label:"Three rounds in seven days",target:3},
 {id:"victory",label:"First out twice in seven days",target:2},
 {id:"social",label:"Three all-human rounds in seven days",target:3}
]);
function challenge(rounds,id,now){
 const goal=GOALS.find(g=>g.id===id)||GOALS[0];
 const recent=Array.isArray(rounds)&&Number.isFinite(now)?rounds.filter(r=>{
  const time=Date.parse(r?.playedAt);
  return Number.isFinite(time)&&time>=now-7*86400000&&time<=now;
 }):[];
 const count=recent.filter(r=>goal.id==="victory"?r.place===1:goal.id==="social"?r.humans===r.players:true).length;
 return {...goal,count:Math.min(goal.target,count),complete:count>=goal.target};
}
module.exports={GOALS,challenge};
