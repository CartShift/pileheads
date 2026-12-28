'use strict';
// AI opponents: what they may see, how they choose, and how long they take.
// `decide` receives an observation and never the game state, so a rival's hand,
// the draw pile and every face-down card are out of reach by construction.
const E=require('../packages/game-engine');
const {ROSTER,aiCharacter}=require('../packages/game-protocol/ai-roster.cjs');

// noise: size of a judgement error. slip: chance of ignoring judgement for one
// ordinary turn. slam/snap: chance of noticing. pace: thinking-time multiplier.
const POLICY=Object.freeze({
 dj:    {noise:15,slip:.12,slam:.70,snap:.80,pace:.85,sets:12,save:-10,climb:0,  block:0,  dump:1,  burn:1,  target:'any'},
 skater:{noise:22,slip:.16,slam:.60,snap:.60,pace:.75,sets:3, save:-18,climb:.6, block:0,  dump:.8, burn:1,  target:'next'},
 chef:  {noise:8, slip:.05,slam:.80,snap:.75,pace:1.1,sets:6, save:5,  climb:0,  block:.5, dump:1.7,burn:.8, target:'leader'},
 hero:  {noise:8, slip:.05,slam:.90,snap:.90,pace:.8, sets:6, save:-4, climb:.7, block:.8, dump:1,  burn:1,  target:'next'},
 burn:  {noise:8, slip:.05,slam:.95,snap:.85,pace:.9, sets:9, save:0,  climb:0,  block:.5, dump:.9, burn:1.9,target:'leader'},
 ghost: {noise:2, slip:.01,slam:.95,snap:.95,pace:1.05,sets:7,save:3,  climb:0,  block:1.1,dump:1.3,burn:1,  target:'leader'},
 zen:   {noise:1, slip:0,  slam:.97,snap:.95,pace:1.3,sets:7, save:0,  climb:0,  block:1.1,dump:1.1,burn:1.1,target:'leader'}
});
const KEEP=Object.freeze({ghost:6,reset:14,skip:2,burn:21,dump:26,under:14});
const face=({kind,rank,action})=>kind==='number'?{kind,rank}:{kind,action};
const total=r=>r.handCount+r.up.length+r.downCount;

/** Everything a human in this seat could see, and nothing else. */
function observe(g,seat){
 const me=g.people[seat],stage=E.stage(g,seat);
 const wire=m=>m.type==='play'&&m.source==='down'?{type:'play',source:'down',index:me.down.findIndex(c=>c.id===m.ids[0])}:m;
 return {seat,stage,limit:g.limit,moves:g.moves,stockCount:g.stock.length,finalDuel:g.endgameRule==='final-duel',
  pile:g.pile.map(face),hand:me.hand.map(c=>({id:c.id,...face(c)})),up:me.up.map(c=>({id:c.id,...face(c)})),downCount:me.down.length,
  rivals:g.people.map((_,k)=>g.people[(seat+k)%g.people.length]).filter(p=>p.seat!==seat&&!p.out)
   .map(p=>({seat:p.seat,up:p.up.map(face),handCount:p.hand.length,downCount:p.down.length})),
  recent:g.events.slice(-24).filter(e=>e.seat===seat&&e.reason==='number').map(e=>e.rank),
  counter:g.pendingCounter?.seat===seat,choosingDump:g.pendingDump?.seat===seat,
  options:E.options(g,seat).map(wire)};
}
const beats=(limit,c)=>c.kind==='action'||!limit||(limit.type==='under'?c.rank<=5:c.rank>=limit.value);
function pickTarget(o,style,random){
 const seats=o.rivals;
 if(style==='any')return seats[Math.floor(random()*seats.length)].seat;
 if(style==='next')return seats[0].seat;
 // Hurt whoever is closest to going out; ties go to the nearest seat.
 return seats.slice().sort((a,b)=>total(a)-total(b))[0].seat;
}
function score(o,m,p){
 const depth=o.pile.length;
 if(m.type==='take'){
  // Picking up early is only sensible while the pile is small and useful.
  const gifts=o.pile.reduce((n,c)=>n+(c.kind==='action'?(c.action==='burn'||c.action==='dump'?8:9):0),0);
  return (o.stockCount?-6:-18)-depth*8+gifts;
 }
 const zone=[...o.hand,...o.up],card=zone.find(c=>c.id===m.ids[0]),n=m.ids.length;
 const run=(()=>{let k=0;for(let i=o.pile.length-1;i>=0&&o.pile[i].kind===card.kind&&o.pile[i].rank===card.rank&&o.pile[i].action===card.action;i--)k++;return k})();
 const four=card.action!=='dump'&&run+n>=4,next=o.rivals[0],leader=o.rivals.reduce((a,b)=>total(b)<total(a)?b:a,next);
 const mine=o.hand.length+o.up.length+o.downCount,late=!o.stockCount;
 // Extra copies only shorten the hand when they are not redrawn at once.
 const shed=(n-1)*((late||o.hand.length>3?p.sets+1:p.sets-3));
 if(four)return 62+depth*2*p.burn+shed;
 // A visible rival on their face-up row can be shut out for certain.
 const shut=limit=>next&&late&&next.handCount===0&&next.up.length&&!next.up.some(c=>beats(limit,c))?(19+depth*3.6)*p.block:0;
 if(card.kind==='number'){
  const limit=card.rank===5?{type:'under'}:{type:'min',value:card.rank};
  let v=63-card.rank*(3.9-3.7*p.climb)+shed+shut(limit);
  if(card.rank===5)v+=late?8*p.block:2;
  if(next&&total(next)<=3)v+=(card.rank===5?6:card.rank)*.6*p.block;
  return v-o.recent.filter(r=>r===card.rank).length*(late?1:2);
 }
 // An escape is worth more early, and nothing once it is the last card.
 let v=21-(KEEP[card.action]+p.save)*(mine<=3?.4:late&&o.hand.length>4?.4:1)+shed;
 if(card.action==='burn')v+=depth*1.1*p.burn+(mine<=2?14:0);
 if(card.action==='dump')v+=(depth*.8+(leader&&total(leader)<=3?9:0))*p.dump+(depth?0:-17);
 if(card.action==='skip')v+=next&&total(next)<=3?8*p.block:0;
 if(card.action==='ghost')v+=shut(o.limit);
 return v;
}
/** Choose one of the observation's own options. `random` is the only other input. */
function decide(o,id,random){
 const p=POLICY[id]||POLICY.zen,blind=o.options.filter(m=>m.source==='down');
 if(o.choosingDump)return {type:'dump-target',target:pickTarget(o,p.target,random)};
 if(o.counter)return o.options[random()<p.slip?1:0];
 if(blind.length)return blind[Math.floor(random()*blind.length)];
 const withTarget=m=>{
  if(m.type!=='play')return m;
  const card=[...o.hand,...o.up].find(c=>c.id===m.ids[0]);
  return card.action==='dump'?{...m,target:pickTarget(o,p.target,random)}:m;
 };
 const plays=o.options.filter(m=>m.type==='play');
 if(!plays.length)return o.options[0];
 // Long two-player endings can repeat for ever between two exact players.
 const slip=o.moves>140?Math.max(p.slip,.25):p.slip;
 if(random()<slip)return withTarget(plays[Math.floor(random()*plays.length)]);
 const noise=()=>(random()+random()-1)*p.noise;
 let best=null,top=-Infinity;
 for(const m of o.options){const v=score(o,m,p)+noise();if(v>top){top=v;best=m}}
 return withTarget(best);
}
/** Turn a decision back into an engine move for the same seat. */
function toMove(g,seat,m){return m.source==='down'&&Number.isInteger(m.index)?{type:'play',source:'down',ids:[g.people[seat].down[m.index].id]}:m}
/** A crew with one easygoing seat first, then harder ones, in random order. */
function lineup(count,random,avoid=[]){
 const pick=list=>list[Math.floor(random()*list.length)],chosen=[];
 for(let i=0;i<count;i++){
  const free=ROSTER.filter(c=>!chosen.includes(c.id)&&!avoid.includes(c.id)),fit=free.filter(c=>i%2===0?c.level===1:c.level>1);
  chosen.push(pick(fit.length?fit:free).id);
 }
 for(let i=chosen.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[chosen[i],chosen[j]]=[chosen[j],chosen[i]]}
 return chosen;
}
module.exports={POLICY,observe,decide,toMove,lineup,aiCharacter};
