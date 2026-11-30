"use strict";
const KEY="pileheads-local-trophies-v1";
const TROPHIES=Object.freeze([
 {id:"first-out",name:"First Out",description:"Finish first in a completed bot match."},
 {id:"snap",name:"Lightning Fingers",description:"Perform a SNAP in a bot match."},
 {id:"slam",name:"The Slammer",description:"Perform a SLAM in a bot match."},
 {id:"burn",name:"Playing with Fire",description:"Play BURN in a bot match."},
 {id:"counter",name:"Return to Sender",description:"Successfully counter a DUMP in a bot match."},
 {id:"clean-win",name:"Clean Sweep",description:"Finish first without picking up a pile."}
]);
function normalize(value){return Array.isArray(value)?TROPHIES.map(t=>t.id).filter(id=>value.includes(id)):[]}
function decode(raw){
 try{const x=JSON.parse(raw||"null");if(x?.version===1&&x.enabled===true)return {version:1,enabled:true,earned:normalize(x.earned)}}catch{}
 return {version:1,enabled:false,earned:[]};
}
function observe(previous,next){
 if(!previous||!next||previous.phase!=="play"||previous.seed!==next.seed||!Number.isSafeInteger(previous.moves)||next.moves!==previous.moves+1||!Array.isArray(next.events))return [];
 const event=next.events.findLast(e=>e&&e.move===next.moves);
 const result=[];
 if(event?.seat===0){
  if(event.type==="followup")result.push("snap");
  if(event.type==="slam")result.push("slam");
  if(event.type==="play"&&event.action==="burn")result.push("burn");
  if(event.type==="counter-dump")result.push("counter");
 }
 if(next.phase==="over"&&next.finishedOrder?.[0]===0){
  result.push("first-out");
  if(next.people?.[0]?.pickups===0)result.push("clean-win");
 }
 return normalize(result);
}
function advance(state,previous,next){
 if(state?.enabled!==true)return {state:decode(null),unlocked:[]};
 const earned=normalize(state.earned),unlocked=observe(previous,next).filter(id=>!earned.includes(id));
 return {state:{version:1,enabled:true,earned:normalize([...earned,...unlocked])},unlocked};
}
module.exports={KEY,TROPHIES,decode,advance,observe};
