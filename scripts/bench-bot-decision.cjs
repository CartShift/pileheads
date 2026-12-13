'use strict';
// CPU-only seeded local decisions; not browser, network, or frame timing.
const {performance}=require('node:perf_hooks');
const E=require('../packages/game-engine').createEngine({now:()=>0});
const {localBotOpportunity,localBotSchedule}=require('../apps/web/lib/local-table-core.cjs');
const choices=[],schedules=[];
function timed(samples,fn){const t=performance.now();const result=fn();samples.push(performance.now()-t);return result;}
for(const players of [2,3,4,5])for(let seed=1;seed<=30;seed++){
 const g=E.create({players,seed});for(let i=0;i<players;i++)E.autoSetup(g,i);g.starterSeat=seed%players;E.start(g);
 for(let step=0;step<100&&g.phase==='play';step++){
  timed(schedules,()=>localBotSchedule(E,g));const bot=localBotOpportunity(E,g);
  if(g.pendingDump)E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));
  else if(bot?.kind==='snap')E.move(g,bot.seat,E.followUpOptions(g,bot.seat)[0]);
  else if(bot?.kind==='slam')E.move(g,bot.seat,E.slamOptions(g,bot.seat)[0]);
  else E.move(g,g.turn,timed(choices,()=>E.choose(g,g.turn)));
  E.invariant(g);
 }
}
function stats(values){values.sort((a,b)=>a-b);const q=p=>Number(values[Math.ceil(values.length*p)-1].toFixed(4));return {samples:values.length,p50Ms:q(.5),p95Ms:q(.95),p99Ms:q(.99),maxMs:q(1)};}
console.log(JSON.stringify({node:process.version,arch:process.arch,seededGames:120,choose:stats(choices),schedule:stats(schedules)},null,2));
