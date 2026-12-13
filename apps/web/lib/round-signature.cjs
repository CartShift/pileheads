"use strict";
const {characterFor}=require("./card-personality.cjs");
// One completed round, not a psychological profile or a persistent account label.
// Require a complete, contiguous committed log; never extrapolate from a tail.
function roundSignature({phase,drill,me,players,moves,events,ruleSet}={}){
 if(phase!=="over"||drill||!Number.isInteger(players)||players<2||players>5||
 !Number.isInteger(me)||me<0||me>=players||!Number.isSafeInteger(moves)||moves<1||moves>100000||
 !Array.isArray(events)||events.length!==moves)return null;
 const counts={reset:0,ghost:0,"down-five":0,skip:0,burn:0,dump:0};
 let eligible=0;
 for(let i=0;i<events.length;i++){
  const e=events[i];
  if(!e||e.move!==i+1||!Number.isInteger(e.seat)||e.seat<0||e.seat>=players||
     typeof e.type!=="string")return null;
  if(e.seat!==me)continue;
  // Blind flips are luck, not a chosen card. Counter passes/takes are not
  // evidence of character preference. Count each committed action once.
  if(e.type==="counter-dump"){eligible++;counts.dump++;continue;}
  if(!["play","slam","followup"].includes(e.type)||!["hand","up"].includes(e.source))continue;
  eligible++;
  if(e.type!=="play")continue;
  if(["reset","ghost","skip","burn","dump"].includes(e.action))counts[e.action]++;
  else if(ruleSet==="under-five"&&e.rank===5&&!e.action)counts["down-five"]++;
 }
 if(eligible<6)return null;
 const ranked=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
 const [id,count]=ranked[0];
 if(count<2||count===ranked[1][1])return null;
 const character=characterFor(id);
 return {id,name:character.name,quip:character.quip,count,eligible};
}
module.exports={roundSignature};
