'use strict';
// Deterministic scheduler simulation, not database or production throughput.
const Poll=require('./realtime-poll-policy.cjs');
function simulate({eventMode=false,durationMs=600000,moveEveryMs=10000}={}){
 if(!Number.isSafeInteger(durationMs)||durationMs<1000||durationMs>3600000||!Number.isSafeInteger(moveEveryMs)||moveEveryMs<Poll.TICK_MS)throw Error('Invalid simulation');
 const p=Poll.createPoll(0);let revision=0,seen=0,checks=0,committedAt=0,maxLagMs=0,notifications=0;
 for(let now=0;now<durationMs;now+=Poll.TICK_MS){
  if(now>0&&now%moveEveryMs===0){revision++;committedAt=now;if(eventMode)Poll.event(p,now);}
  if(!Poll.takeDue(p,now,eventMode))continue;
  checks++;
  if(seen!==revision){seen=revision;notifications++;maxLagMs=Math.max(maxLagMs,now-committedAt);if(!eventMode)Poll.activity(p,now);}
 }
 return {checks,notifications,committedMoves:revision,maxLagMs,seconds:durationMs/1000};
}
function compare(options){
 const polling=simulate({...options,eventMode:false}),events=simulate({...options,eventMode:true});
 return {polling,events,checkReductionPercent:Math.round((1-events.checks/polling.checks)*1000)/10};
}
if(require.main===module)console.log(JSON.stringify({kind:'deterministic policy simulation, not live performance or savings',active:compare(),idle:compare({moveEveryMs:3600000})},null,2));
module.exports={simulate,compare};
