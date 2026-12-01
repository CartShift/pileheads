'use strict';
const assert=require('node:assert/strict');
const E=require('../packages/game-engine');
const S=require('../scripts/online-game.cjs');
function fixture({players=3,ruleSet='under-five',rank=5,action=null,pile=0,held=1}={}){
 const g=E.create({players,ruleSet,seed:123}),deck=E.effectiveDeck(g);
 const f=deck.filter(c=>action?c.action===action:c.rank===rank),rest=deck.filter(c=>!f.includes(c));
 g.stock=[];g.pile=[rest.shift(),...f.slice(0,pile)];g.ashes=[];
 for(const p of g.people){p.hand=[];p.up=[];p.down=[];p.out=false}
 g.people[0].hand=[...f.slice(pile,pile+held),rest.shift()];
 for(const p of g.people.slice(1))p.hand=[rest.shift()];
 g.ashes=[...rest,...f.slice(pile+held)];g.phase='play';g.turn=0;
 g.limit={type:'min',value:4};g.slamOpen=pile>0;E.invariant(g);return g;
}
assert.equal(E.deck().length,58);
assert.equal(E.DECK_SIZE,58);
assert.equal(E.deck('pilehead-1.7.0').length,54);
assert.equal(E.create({players:3}).ruleSet,'under-five');
const experiment=E.create({players:3,ruleSet:'under-five'});
assert.equal(experiment.version,E.VERSION);
assert.equal(E.effectiveDeck(experiment).length,58);
assert.equal(E.effectiveDeck(E.create({players:2,ruleSet:'under-five'})).length,54);
assert.equal(E.effectiveDeck(experiment).filter(c=>c.action==='under').length,0);
for(const a of ['reset','ghost','skip','burn'])assert.equal(E.effectiveDeck(experiment).filter(c=>c.action===a).length,4);
assert.equal(E.effectiveDeck(experiment).filter(c=>c.action==='dump').length,2);
assert.throws(()=>E.create({ruleSet:'unknown'}));
assert.doesNotThrow(()=>E.invariant({...experiment,publicMatch:true}));
assert.throws(()=>E.invariant({...experiment,version:'pilehead-1.7.0'}));
assert.deepEqual(E.restore(E.serialize(experiment)),experiment);
const g=fixture();const five=g.people[0].hand.find(c=>c.rank===5);
g.limit={type:'min',value:6};assert.equal(E.isLegal(g,five),false);
g.limit={type:'min',value:5};assert.equal(E.isLegal(g,five),true);
E.move(g,0,{type:'play',source:'hand',ids:[five.id]});
assert.equal(g.limit.type,'under');
assert.equal(E.isLegal(g,{kind:'number',rank:5}),true);
assert.equal(E.isLegal(g,{kind:'number',rank:6}),false);
assert.equal(E.isLegal(g,{kind:'action',action:'ghost'}),true);
for(const action of ['reset','ghost','skip','burn']){
 const a=fixture({action,pile:0,held:4});
 const slam=E.slamOptions(a,0)[0];assert.ok(slam);assert.equal(slam.ids.length,4);
 assert.equal(E.move(a,0,slam).burned,true);assert.equal(a.pile.length,0);assert.equal(a.turn,0);
 if(action!=='burn'){
 const b=fixture({action,pile:2,held:2});assert.equal(E.move(b,0,E.slamOptions(b,0)[0]).burned,true);
 const c=fixture({action,pile:3,held:1});const ev=E.move(c,0,{type:'play',source:'hand',ids:[c.people[0].hand.find(x=>x.action===action).id]});
 assert.equal(ev.burned,true);assert.equal(ev.reason,'four');assert.equal(c.turn,0);
 }
}
const original=fixture({ruleSet:'original'});E.move(original,0,{type:'play',source:'hand',ids:[original.people[0].hand.find(c=>c.rank===5).id]});assert.equal(original.limit.type,'min');
const fresh=S.freshGame({players:3,humans:2,bots:1});
assert.equal(fresh.version,E.VERSION);assert.equal(E.count(fresh),58);assert.equal(fresh.people.length,3);E.invariant(fresh);
console.log('PASS official 5 DOWN rules, snapshots, action SLAM and online deal');
