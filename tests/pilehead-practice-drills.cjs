"use strict";
const assert=require("node:assert/strict");
const E=require("../packages/game-engine");
const {DRILLS,buildDrill}=require("../apps/web/lib/practice-drills.cjs");
for(const {id} of DRILLS){
  const game=buildDrill(E,id);
  assert.equal(game.phase,"play");
  assert.equal(game.people.length,id==="skip"?3:2);
  assert.equal(E.invariant(game),true);
  const before=game.moves;
  const move=id==="snap"?E.followUpOptions(game,0)[0]:
    id==="slam"?E.slamOptions(game,0)[0]:
    id==="counter"?E.options(game,0).find(m=>m.type==="counter-dump"):
    E.options(game,0).find(m=>m.type==="play"&&m.ids?.length===1&&game.people[0].hand.some(c=>c.id===m.ids[0]&&(id==='down-five'?c.kind==='number'&&c.rank===5:c.action===id)));
  assert.ok(move,"drill has a real legal move");
  const event=E.move(game,0,move);
  assert.equal(game.moves,before+1);
  assert.equal(event.type,id==="snap"?"followup":id==="slam"?"slam":id==="counter"?"counter-dump":"play");
  assert.equal(E.invariant(game),true);
  assert.equal(require("../apps/web/lib/academy-core.cjs").achieved(id,before,game.events),true);
  if(id==="skip")assert.equal(game.turn,2);
  if(id==="reset"||id==="burn"||id==="dump")assert.equal(game.limit,null);
  if(id==="ghost")assert.deepEqual(game.limit,{type:"min",value:8});
  if(id==="down-five"){assert.deepEqual(game.limit,{type:"under"});assert.equal(E.isLegal(game,{kind:"number",rank:5}),true);assert.equal(E.isLegal(game,{kind:"number",rank:6}),false);}
  if(id==="counter"){
    const pass=buildDrill(E,id);
    E.move(pass,0,{type:"counter-pass"});
    assert.equal(pass.pendingCounter,null);
    assert.equal(E.invariant(pass),true);
  }
}
assert.throws(()=>buildDrill(E,"unknown"),/Unknown/);
console.log("PASS isolated special-move drills: all nine lessons, correct effects and card conservation");
