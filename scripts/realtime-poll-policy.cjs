'use strict';
// A single batched revision query per due room, fast only during recent play.
// These are scheduling targets, not a network SLA. Clock is injected in tests.
const FAST_MS=750, IDLE_MS=2500, ACTIVE_MS=30000, TICK_MS=250, EVENT_RECOVERY_MS=15000;
function createPoll(now){
 return {nextAt:now,fastUntil:now+ACTIVE_MS,lastPollAt:-Infinity,lastHintAt:-Infinity,retryAfter:0,failures:0};
}
function activity(p,now){
 p.fastUntil=now+ACTIVE_MS;
 p.nextAt=Math.min(p.nextAt,now+FAST_MS);
}
function hint(p,now){
 if(now-p.lastHintAt<FAST_MS)return false;
 p.lastHintAt=now;
 // Hints may advance a bounded check, but only observed activity extends fast polling.
 p.nextAt=Math.min(p.nextAt,now);
 return true;
}
function event(p,now){p.nextAt=Math.min(p.nextAt,now);}
function feedChanged(p,now,healthy){
 event(p,now);if(!healthy)activity(p,now);
}
function takeDue(p,now,eventHealthy=false){
 if(now<Math.max(p.nextAt,p.lastPollAt+FAST_MS,p.retryAfter))return false;
 p.lastPollAt=now;
 p.nextAt=now+(eventHealthy?EVENT_RECOVERY_MS:now<p.fastUntil?FAST_MS:IDLE_MS);
 return true;
}
function failed(p,now,random=Math.random){
 p.failures=Math.min(p.failures+1,5);
 const base=Math.min(30000,IDLE_MS*2**(p.failures-1));
 const jitter=p.failures===1?0:Math.floor(base*.2*random());
 p.retryAfter=now+Math.min(30000,base+jitter);
}
function succeeded(p){p.failures=0;p.retryAfter=0;}
module.exports={FAST_MS,IDLE_MS,ACTIVE_MS,TICK_MS,EVENT_RECOVERY_MS,createPoll,activity,hint,event,feedChanged,takeDue,failed,succeeded};
