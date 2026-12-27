'use strict';
const assert=require('node:assert/strict');
const E=require('../packages/game-engine').createEngine({now:()=>0});
const {localBotOpportunity,localBotSchedule,asLocalRoom,REACTION_MS,FINISHING_MS}=require('../apps/web/lib/local-table-core.cjs');
const {fromCommittedEvent,presentationMs}=require('../apps/web/lib/motion-core.cjs');
const beats=new Set();
let snapWindows=0,normalWindows=0;
for(const players of [2,3,4,5])for(let seed=1;seed<=12;seed++){
 const g=E.create({players,seed});
 for(let i=0;i<players;i++)E.autoSetup(g,i);
 const setup=asLocalRoom(E,g);
 assert.equal(setup.phase,'setup');
 assert.equal(localBotOpportunity(E,g),null);
 assert.deepEqual(setup.legal,[]);
 g.starterSeat=seed%players;E.start(g);
 for(let step=0;step<40&&g.phase==='play';step++){
  const before=JSON.stringify(g),v=asLocalRoom(E,g),bot=localBotOpportunity(E,g);
  assert.equal(JSON.stringify(g),before,'selectors must not mutate engine state');
  assert.equal(v.stockCount,g.stock.length);
  assert.equal(v.ashesCount,g.ashes.length);
  assert.deepEqual(v.pile,g.pile);
  assert.deepEqual(v.legal,g.turn===0?E.options(g,0):[]);
  assert.deepEqual(v.followup,E.followUpOptions(g,0));
  assert.deepEqual(v.slam,E.slamOptions(g,0));
  for(const p of v.players){
   assert.equal(p.handCount,g.people[p.seat].hand.length);
   assert.deepEqual(p.blindSlots,Array.from({length:p.downCount},(_,i)=>i));
  }
  const schedule=localBotSchedule(E,g);
  if(bot){
   assert.ok(bot.seat>0&&!g.people[bot.seat].out);
   const humanCanSnap=E.followUpOptions(g,0).length>0;
   const humanCanSlam=E.slamOptions(g,0).length>0;
   const cue=fromCommittedEvent(g.events.at(-1),g.ruleSet);
   if(humanCanSnap||humanCanSlam)assert.equal(schedule.delayMs,REACTION_MS);
   else if(g.people[0].out)assert.equal(schedule.delayMs,FINISHING_MS);
   else{
    assert.ok(schedule.delayMs>=720&&schedule.delayMs<=2000,'bot beat stays brisk: '+schedule.delayMs);
    if(cue)assert.ok(schedule.delayMs>presentationMs(cue),'a bot never talks over a big move');
    beats.add(schedule.delayMs);
   }
   assert.deepEqual(localBotSchedule(E,structuredClone(g)),schedule,'unchanged state keeps its timer');
   if(humanCanSnap)snapWindows++;else if(!humanCanSlam)normalWindows++;
  }else assert.equal(schedule,null);
  assert.equal(JSON.stringify(g),before,'scheduler must not mutate engine state');
  if(g.pendingDump)E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));
  else if(bot?.kind==='snap')E.move(g,bot.seat,E.followUpOptions(g,bot.seat)[0]);
  else if(bot?.kind==='slam')E.move(g,bot.seat,E.slamOptions(g,bot.seat)[0]);
  else E.move(g,g.turn,E.choose(g,g.turn));
  E.invariant(g);
 }
}
const fixture={phase:'play',pendingDump:{seat:0},people:[],turn:0};
assert.equal(localBotOpportunity(E,fixture),null);
assert.deepEqual(localBotOpportunity(E,{...fixture,pendingDump:{seat:2}}),{seat:2,kind:'dump',ids:''});
assert.ok(snapWindows>0,'seeded games exercise human SNAP windows');
assert.ok(normalWindows>0,'seeded games exercise normal fast bot turns');
// Explicit timing transitions, independent of random deals.
const state={phase:'play',seed:42,turn:1,moves:3,events:[{type:'play',move:3}],people:[{seat:0},{seat:1}]};
const fake={followUpOptions:(g,seat)=>seat===0&&g.canSnap?[{ids:[1]}]:[],slamOptions:(g,seat)=>seat===0&&g.canSlam?[{ids:[2]}]:[]};
const normal=localBotSchedule(fake,state);
const snap=localBotSchedule(fake,{...state,canSnap:true});
assert.ok(normal.delayMs>=720&&normal.delayMs<=1060);
assert.ok(beats.size>20,'bot turns vary instead of ticking');
assert.equal(localBotSchedule(fake,{...state,people:[{seat:0,out:true},{seat:1}]}).delayMs,FINISHING_MS,'bots finish quickly once the human is out');
assert.equal(snap.delayMs,2200);
const slam=localBotSchedule(fake,{...state,canSlam:true});
assert.equal(slam.delayMs,2200);
assert.notEqual(slam.key,normal.key);
assert.notEqual(slam.key,snap.key);
assert.equal(localBotSchedule(fake,{...state,canSnap:true,canSlam:true}).delayMs,2200);
assert.notEqual(snap.key,normal.key);
assert.notEqual(localBotSchedule(fake,{...state,canSnap:true,moves:4}).key,snap.key);
assert.equal(localBotSchedule(fake,{...state,turn:0,canSnap:true}),null);
console.log('PASS local table projection, bot selector parity and SNAP reaction timing across seeded games');
