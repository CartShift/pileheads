"use strict";
const assert=require("node:assert/strict");
const E=require("../packages/game-engine");
const {challengeFor,completed,share}=require("../apps/web/lib/daily-challenge.cjs");
const {DRILLS,buildDrill}=require("../apps/web/lib/practice-drills.cjs");
const {achieved}=require("../apps/web/lib/academy-core.cjs");
const day=86400000,start=Date.UTC(2026,11,1),seen=new Set();
for(let i=0;i<DRILLS.length;i++){
 const now=start+i*day,d=challengeFor(now);
 assert.deepEqual(d,challengeFor(now+day-1));seen.add(d.id);
 assert.notEqual(d.date,challengeFor(now+day).date);
 const g=buildDrill(E,d.id),before=g.moves;
 const m=d.id==="snap"?E.followUpOptions(g,0)[0]:d.id==="slam"?E.slamOptions(g,0)[0]:d.id==="counter"?E.options(g,0).find(m=>m.type==="counter-dump"):E.options(g,0).find(m=>m.type==="play"&&m.ids?.length===1&&g.people[0].hand.some(c=>c.id===m.ids[0]&&(d.id==="down-five"?c.kind==="number"&&c.rank===5:c.action===d.id)));
 assert.ok(m);assert.equal(achieved(d.id,before,g.events),false);E.move(g,0,m);if(d.id==="down-five"){assert.equal(g.limit.type,"under");assert.equal(E.isLegal(g,{kind:"number",rank:6}),false);assert.equal(E.isLegal(g,{kind:"number",rank:5}),true);}assert.equal(achieved(d.id,before,g.events),true);assert.equal(E.invariant(g),true);
 assert.equal(completed(d.date,d.date),true);assert.equal(completed(d.date,challengeFor(now+day).date),false);
 const p=share(d.date),url=new URL(p.url);assert.equal(url.origin,"https://pileheads.com");assert.equal(url.pathname,"/play");assert.equal(url.searchParams.get("utm_source"),"player_share");assert.equal(url.hash,"#solo-table");assert.ok(!p.text.includes(d.id));
}
assert.equal(seen.size,DRILLS.length);assert.equal(completed(null,"2026-12-01"),false);assert.throws(()=>share("private token"));assert.throws(()=>challengeFor(NaN));
console.log("PASS daily UTC rotation, engine-validated completion, local reset and safe public share");
