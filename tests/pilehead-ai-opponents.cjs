'use strict';
// AI opponents: legal, fair, distinct, and exactly as good as their label says.
const assert=require('node:assert/strict'),E=require('../packages/game-engine'),AI=require('../scripts/ai-opponents.cjs');
const {ROSTER,LEVELS,MOMENTS,aiCharacter,aiLine}=require('../packages/game-protocol/ai-roster.cjs');
const {tableName,isTableName}=require('../packages/game-protocol/table-names.cjs');
let state=20261228;
const random=()=>{state=(state+0x6D2B79F5)|0;let t=Math.imul(state^state>>>15,1|state);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

assert.equal(new Set(ROSTER.map(c=>c.id)).size,ROSTER.length);assert.equal(new Set(ROSTER.map(c=>c.name)).size,ROSTER.length);
for(const c of ROSTER){
 assert.ok(AI.POLICY[c.id]&&LEVELS[c.level]&&c.style&&/^#[0-9a-f]{6}$/.test(c.color),c.id);
 for(const m of MOMENTS)assert.ok(aiLine(c.id+'.'+m)?.length<=34,c.id+'.'+m);
}
assert.equal(aiLine('zen.<b>'),null);assert.equal(aiLine('nobody.hello'),null);assert.equal(aiCharacter('dj').name,'Deuce');
assert.ok(isTableName(tableName(random)));for(const bad of ['Yotam','Lucky otter','Lucky Otter Otter','',null])assert.equal(isTableName(bad),false);
for(let i=0;i<40;i++){const l=AI.lineup(2,random).map(id=>aiCharacter(id).level).sort();assert.equal(l[0],1,'always one easygoing seat');assert.ok(l[1]>1)}

/** Re-deal every card this seat cannot see. Nothing it decides may change. */
function reshuffleHidden(g,seat){
 const h=structuredClone(g),zones=[h.stock,...h.people.flatMap(p=>p.seat===seat?[p.down]:[p.hand,p.down])];
 // Cards in the last pile someone picked up are public knowledge a careful
 // person could remember; the AI does not track them, so they move as well.
 const cards=shuffle(zones.flat());for(const z of zones)for(let i=0;i<z.length;i++)z[i]=cards.pop();
 return h;
}
const seen={};let checks=0;
function game(ids,{check=false}={}){
 const g=E.create({players:ids.length,seed:Math.floor(random()*2**32)});ids.forEach((_,i)=>E.autoSetup(g,i));
 g.starterSeat=Math.floor(random()*ids.length);E.start(g);
 while(g.phase==='play'){
  assert.ok(g.moves<1500,'a match always ends');
  const fast=ids.findIndex((id,i)=>{const s=E.followUpOptions(g,i)[0],l=E.slamOptions(g,i)[0];return s&&random()<AI.POLICY[id].snap||l&&random()<AI.POLICY[id].slam});
  if(fast>=0){E.move(g,fast,E.followUpOptions(g,fast)[0]||E.slamOptions(g,fast)[0])}
  else{
   const seat=g.pendingDump?.seat??g.pendingCounter?.seat??g.turn,o=AI.observe(g,seat),from=state,m=AI.decide(o,ids[seat],random),to=state;
   if(check&&random()<.25){
    const other=reshuffleHidden(g,seat),text=JSON.stringify(o);
    for(const c of [...g.stock,...g.people.flatMap(p=>p.seat===seat?p.down:[...p.hand,...p.down])])assert.ok(!text.includes('"id":'+c.id+','),'a hidden card reached the AI');
    // Own options depend only on own cards, so the whole observation must match.
    assert.deepEqual(AI.observe(other,seat),o);
    state=from;assert.deepEqual(AI.decide(AI.observe(other,seat),ids[seat],random),m);assert.equal(state,to);checks++;
   }
   if(m.type==='dump-target')E.resolveDump(g,seat,m.target);else E.move(g,seat,AI.toMove(g,seat,m));
  }
  const e=g.events.at(-1);seen[e.type]=(seen[e.type]||0)+1;if(e.reason)seen[e.reason]=(seen[e.reason]||0)+1;
 }
 return [...g.finishedOrder,g.loser];
}
const names=ROSTER.map(c=>c.id);
for(let i=0;i<60;i++)game(shuffle([...names]).slice(0,2+i%4),{check:true});
assert.ok(checks>800,checks+' fairness checks');
for(const what of ['slam','followup','take','blind-fail','counter-dump','dump','burn','skip','reset','ghost','four'])assert.ok(seen[what]>0,what+' happens in ordinary AI play');

// Labels are honest: compare levels at mixed tables of three.
const points={1:[0,0],2:[0,0],3:[0,0]};
for(let i=0;i<1500;i++){
 const ids=shuffle([1,2,3].map(l=>{const c=ROSTER.filter(x=>x.level===l);return c[i%c.length].id}));
 game(ids).forEach((seat,place)=>{const p=points[aiCharacter(ids[seat]).level];p[0]+=2-place;p[1]++});
}
const avg=l=>points[l][0]/points[l][1];
assert.ok(avg(3)>avg(2)+.04&&avg(2)>avg(1)+.12,'levels: '+[1,2,3].map(l=>avg(l).toFixed(2)).join(' < '));
console.log('PASS AI opponents: '+checks+' hidden-card fairness checks, all mechanics, honest levels ('+[1,2,3].map(l=>LEVELS[l]+' '+avg(l).toFixed(2)).join(', ')+' points of 2)');
