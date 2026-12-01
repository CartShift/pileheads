'use strict';
// Controlled numeric UNDER balance experiment. Offline only.
const {experiment}=require('./bench-action-slam-experiment.cjs');
const assert=require('node:assert/strict');
const policies=['greedy','saver','random'];
const variants=[
 ['54-current',[],0],['62-free',['reset','ghost','skip','under'],0],
 ['58-no-under',['reset','ghost','skip'],-1],
 ...[4,5,6,7].map(rank=>['58-under-'+rank,['reset','ghost','skip'],rank]),
 ['56-under-5-two-skip',['reset','ghost'],5]
];
function run(E,players,games,offset=0){
 const out={games,players,moves:0,cap:0,turns:0,forced:0,onlySpecial:0,action:0,take:0,taken:0,large:0,blind:0,slam:0,burn:0,under:0,underTurns:0,underForced:0,underOnlySpecial:0,latePickup:0,comeback:0,latePickupGames:0,lateTurns:0,lateForced:0};
 const ms=[];
 for(let i=0;i<games;i++){
  const j=i+offset,g=E.create({players,seed:(20261128+Math.imul(j,2654435761))>>>0});
  for(let k=0;k<players;k++)E.autoSetup(g,k);g.starterSeat=j%players;E.start(g);
  let step=0,late=new Set();
  while(g.phase==='play'&&step++<1800){
   let ev;
   if(g.pendingDump)ev=E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));
   else{
    const snap=g.people.find(p=>E.followUpOptions(g,p.seat).length),slam=snap?null:g.people.find(p=>E.slamOptions(g,p.seat).length);
    if(snap)ev=E.move(g,snap.seat,E.followUpOptions(g,snap.seat)[0]);
    else if(slam)ev=E.move(g,slam.seat,E.slamOptions(g,slam.seat)[0]);
    else{
     const seat=g.turn,p=g.people[seat],stage=E.stage(g,seat);
     if(!g.pendingCounter&&stage!=='down'){
      out.turns++;const legal=p[stage].filter(c=>E.isLegal(g,c)),number=legal.some(c=>c.kind==='number');
      if(!legal.length)out.forced++;else if(!number)out.onlySpecial++;
      if(!g.stock.length){out.lateTurns++;if(!legal.length)out.lateForced++}
      if(g.limit?.type==='under'){out.underTurns++;if(!legal.length)out.underForced++;else if(!number)out.underOnlySpecial++}
     }
     const remain=p.hand.length+p.up.length+p.down.length;
     const move=E.choose(g,seat,policies[(seat+Math.floor(j/players))%3]);
     if(move.type==='take'&&!g.pendingCounter){out.take++;out.taken+=g.pile.length;if(g.pile.length>=8)out.large++;if(!g.stock.length&&remain<=3){out.latePickup++;late.add(seat)}}
     ev=E.move(g,seat,move);
    }
   }
   if(ev){if(ev.action)out.action++;if(ev.type==='blind-fail'||ev.reason==='blind-fail')out.blind++;if(ev.reason==='slam')out.slam++;if(ev.burned)out.burn++;if(g.limit?.type==='under'&&(ev.reason==='number'||ev.reason==='under'))out.under++}
   E.invariant(g);if(g.events.length>96)g.events.splice(0,g.events.length-96);
  }
  out.moves+=g.moves;ms.push(g.moves);if(late.size)out.latePickupGames++;
  if(g.phase!=='over')out.cap++;else if(late.has(g.finishedOrder[0]))out.comeback++;
 }
 ms.sort((a,b)=>a-b);out.p95=ms[Math.ceil(ms.length*.95)-1];out.p99=ms[Math.ceil(ms.length*.99)-1];return out;
}
function targeted(){
 let passed=0;
 for(const rank of [4,5,6,7]){
  const E=experiment(['reset','ghost','skip'],true,rank,true)({now:()=>0});
  const all=E.deck(),f=all.filter(c=>c.kind==='number'&&c.rank===rank);
  assert.equal(all.length,58);assert.equal(f.length,4);assert.equal(E.effectiveDeck(E.create({players:2})).length,54);
  for(const [limit,expected] of [[null,true],[{type:'min',value:rank},true],[{type:'min',value:rank+1},false],[{type:'under'},true]]){
   assert.equal(E.isLegal({limit},f[0]),expected);passed++;
  }
  for(const c of all.filter(c=>c.kind==='number'))assert.equal(E.isLegal({limit:{type:'under'}},c),c.rank<=rank);
  for(const c of all.filter(c=>c.kind==='action'))assert.ok(E.isLegal({limit:{type:'under'}},c));
  const g=E.create({players:3}),rest=all.filter(c=>!f.includes(c)),top=rest.shift();
  g.phase='play';g.turn=0;g.stock=[];g.pile=[top];g.limit={type:'min',value:rank};g.ashes=[];
  for(const p of g.people){p.hand=[];p.up=[];p.down=[];p.out=false}
  g.people[0].hand=[f[0],...rest.splice(0,2)];g.people[1].hand=[...f.slice(1),rest.shift()];g.people[2].hand=[rest.shift()];g.ashes=rest;
  E.invariant(g);let ev=E.move(g,0,{type:'play',source:'hand',ids:[f[0].id]});assert.equal(g.limit.type,'under');assert.ok(!ev.burned);passed++;
  const slam=E.slamOptions(g,1)[0];assert.ok(slam);ev=E.move(g,1,slam);assert.ok(ev.burned&&!g.pile.length&&g.limit===null);E.invariant(g);passed++;
 }
 return passed;
}
function compare(games,offset=0,names=variants.map(v=>v[0])){
 return variants.filter(v=>names.includes(v[0])).map(([name,actions,rank])=>{
  const E=experiment(actions,true,rank,true)({now:()=>0});
  return {name,deck:E.deck().length,results:[2,3,4,5].map(p=>run(E,p,games,offset))};
 });
}
if(require.main===module)console.log(JSON.stringify({targeted:targeted(),results:compare(Number(process.argv[2]||500),Number(process.argv[3]||300))},null,2));
module.exports={targeted,compare};
