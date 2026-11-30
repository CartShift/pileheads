"use strict";
const assert=require("node:assert/strict"),C=require("../apps/web/lib/local-trophies-core.cjs");
const E=require("../packages/game-engine"),D=require("../apps/web/lib/practice-drills.cjs");
const enabled=C.decode('{"version":1,"enabled":true,"earned":[]}');
assert.equal(C.decode("bad").enabled,false);
for(const [id,trophy] of [["snap","snap"],["slam","slam"],["counter","counter"],["burn","burn"]]){
 const game=D.buildDrill(E,id),previous=structuredClone(game);
 const move=id==="snap"?E.followUpOptions(game,0)[0]:id==="slam"?E.slamOptions(game,0)[0]:id==="counter"?E.options(game,0).find(m=>m.type==="counter-dump"):E.options(game,0).find(m=>m.type==="play"&&m.ids?.length===1&&game.people[0].hand.some(c=>c.id===m.ids[0]&&c.action==="burn"));
 E.move(game,0,move);
 const result=C.advance(enabled,previous,game);
 assert.ok(result.unlocked.includes(trophy));
 assert.deepEqual(C.advance(result.state,previous,game).unlocked,[]);
 assert.deepEqual(C.advance(C.decode(null),previous,game).unlocked,[]);
}
const previous={phase:"play",seed:1,moves:3},next={phase:"over",seed:1,moves:4,events:[{move:4,type:"play",seat:1}],finishedOrder:[0],people:[{pickups:0}]};
assert.deepEqual(C.observe(previous,next),["first-out","clean-win"]);
assert.deepEqual(C.observe({...previous,moves:4},next),[]);
assert.deepEqual(C.observe({...previous,seed:2},next),[]);
assert.deepEqual(C.observe(previous,{...next,finishedOrder:[1]}),[]);
console.log("PASS local trophies: opt-in, committed engine actions, deduplication and completed wins");
