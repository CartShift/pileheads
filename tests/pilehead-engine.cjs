'use strict';
const assert=require('node:assert/strict');
const E=require('../dist/pilehead/engine.js');
let checks=0;
function test(name,fn){fn();checks++;console.log('PASS '+name)}
function zones(g){return[g.stock,g.pile,g.ashes,...g.people.flatMap(p=>[p.hand,p.up,p.down])]}
function extract(g,predicate){for(const z of zones(g)){const i=z.findIndex(predicate);if(i>=0)return z.splice(i,1)[0]}
 throw Error('Fixture card not found')}
function inject(g,seat,source,predicate){const card=extract(g,predicate),arr=g.people[seat][source],old=arr.pop();if(old)g.stock.push(old);arr.push(card);return card}
function opened(players=2,seed=42,endgameRule='classic'){const g=E.create({players,seed,endgameRule});E.start(g);return g}

test('58 distinct physical cards: forty numbers and eighteen actions',()=>{
 const a=E.deck();assert.equal(a.length,58);assert.equal(new Set(a.map(c=>c.id)).size,58);
 for(let n=1;n<=10;n++)assert.equal(a.filter(c=>c.rank===n).length,4);
 for(const [kind,count]of Object.entries(E.ACTIONS))assert.equal(a.filter(c=>c.action===kind).length,count);
 assert.deepEqual(E.deck('pilehead-1.5.0'),E.deck('pilehead-1.7.0').filter(c=>c.id<52));
 assert.deepEqual(a.filter(c=>c.id>=52).map(c=>c.action),['burn','burn','reset','reset','ghost','ghost','skip','skip']);
 for(let players=2;players<=5;players++){const g=E.create({players});const total=players===2?54:58;
   assert.equal(g.stock.length,total-players*9);assert.equal(E.count(g),total);
   assert.equal(g.omitSkip,players===2);assert.equal(E.effectiveDeck(g).some(c=>c.action==='skip'),players!==2);
  for(const p of g.people)assert.deepEqual([p.hand.length,p.up.length,p.down.length],[3,3,3])}
});
test('reproducible shuffle and legal setup exchange',()=>{
 const a=E.create({players:4,seed:123}),b=E.create({players:4,seed:123});
 assert.deepEqual(a,b);const h=a.people[0].hand[0].id,u=a.people[0].up[0].id;
 E.swap(a,0,h,u);assert.equal(a.people[0].hand[0].id,u);assert.equal(a.people[0].up[0].id,h);
 E.invariant(a);E.start(a);assert.throws(()=>E.swap(a,0,u,h));
});
test('5 DOWN sets a 1–5 limit and GHOST preserves it',()=>{
 const g=opened();g.limit={type:'min',value:9};
 assert.equal(E.isLegal(g,{kind:'number',rank:8}),false);
 assert.equal(E.isLegal(g,{kind:'number',rank:9}),true);
 assert.equal(E.isLegal(g,{kind:'action',action:'ghost'}),true);
 g.limit={type:'under'};
 assert.equal(E.isLegal(g,{kind:'number',rank:5}),true);
 assert.equal(E.isLegal(g,{kind:'number',rank:6}),false);
 assert.equal(E.isLegal(g,{kind:'number',rank:4}),true);
 const ghost=inject(g,0,'hand',c=>c.action==='ghost');
 E.move(g,0,{type:'play',source:'hand',ids:[ghost.id]});
 assert.equal(g.limit.type,'under');assert.equal(g.turn,1);E.invariant(g);
});
test('RESET cancels UNDER and BURN clears pile and grants a repeat turn',()=>{
 const g=opened();g.limit={type:'under'};
 const reset=inject(g,0,'hand',c=>c.action==='reset');
 E.move(g,0,{type:'play',source:'hand',ids:[reset.id]});
 assert.equal(g.limit,null);assert.equal(g.turn,1);
 const burn=inject(g,1,'hand',c=>c.action==='burn');
 const event=E.move(g,1,{type:'play',source:'hand',ids:[burn.id]});
 assert.equal(event.burned,true);assert.equal(g.pile.length,0);assert.equal(g.turn,1);E.invariant(g);
});
test('SKIP jumps to player after next, and in two seats grants extra turn',()=>{
 for(const players of [2,3]){const g=players===2?E.create({players,seed:42,omitSkip:false}):opened(players);
  if(players===2)E.start(g);const skip=inject(g,0,'hand',c=>c.action==='skip');
 E.move(g,0,{type:'play',source:'hand',ids:[skip.id]});
 assert.equal(g.turn,players===2?0:2);E.invariant(g)}
});
test('playing matching numbers together can burn four in a row',()=>{
 const g=opened(),four=Array.from({length:4},()=>extract(g,c=>c.rank===6));
 g.pile.push(four[0]);g.stock.push(...g.people[0].hand.splice(0));g.people[0].hand.push(...four.slice(1));
 const out=E.move(g,0,{type:'play',source:'hand',ids:four.slice(1).map(c=>c.id)});
 assert.equal(out.reason,'four');assert.equal(g.pile.length,0);assert.equal(g.ashes.length,4);
 assert.equal(g.turn,0);E.invariant(g);
});
test('out-of-turn SLAM burns a public top run with matching private cards',()=>{
 const g=opened(),four=Array.from({length:4},()=>extract(g,c=>c.rank===5));
 g.pile.push(...four.slice(0,3));const old=g.people[1].hand.pop();if(old)g.stock.push(old);g.people[1].hand.push(four[3]);
 g.slamOpen=true;g.turn=0;
 const slam=E.slamOptions(g,1)[0];assert.ok(slam);
 const event=E.move(g,1,slam);assert.equal(event.reason,'slam');
 assert.equal(g.pile.length,0);assert.equal(g.ashes.length,4);
 assert.equal(g.turn,1);E.invariant(g);
});

test('complete four-of-a-kind from hand can SLAM out of turn without matching pile top',()=>{
 const g=opened(2,307),four=Array.from({length:4},()=>extract(g,c=>c.kind==='number'&&c.rank===8));
 const previous=g.people[1].hand.splice(0);
 g.stock.push(...previous);g.people[1].hand.push(...four);
 g.pile.push(extract(g,c=>c.kind==='number'&&c.rank===2));
 g.slamOpen=false;g.turn=0;
 const option=E.slamOptions(g,1)[0];assert.ok(option);assert.equal(option.ids.length,4);
 const event=E.move(g,1,option);
 assert.equal(event.reason,'slam');assert.equal(event.burned,true);
 assert.equal(g.pile.length,0);assert.equal(g.ashes.length,5);
 assert.equal(g.turn,1);E.invariant(g);
});
test('SLAM cannot use blind cards; action breaks the numeric streak',()=>{
 const g=opened(),four=Array.from({length:4},()=>extract(g,c=>c.rank===2));
 g.pile.push(...four.slice(0,2));
 g.people[1].down.push(...four.slice(2));g.slamOpen=true;
 g.ashes.push(...g.stock.splice(0),...g.people[1].hand.splice(0),...g.people[1].up.splice(0));
 assert.equal(E.stage(g,1),'down');assert.equal(E.slamOptions(g,1).length,0);
 const ghost=extract(g,c=>c.action==='ghost');g.pile.push(ghost);
 assert.equal(E.topRun(g).count,1);assert.equal(E.topRun(g).action,'ghost');E.invariant(g);
});
test('illegal blind flip joins the pile and is picked up to the hand',()=>{
 const g=opened(2,42,'final-duel');g.ashes.push(...g.stock.splice(0),...g.people[0].hand.splice(0),...g.people[0].up.splice(0));
 const card=g.people[0].down[0],replacement=extract(g,c=>c.kind==='number'&&c.rank===1);
 g.ashes.push(card);g.people[0].down[0]=replacement;
 g.pile.push(g.ashes.pop());g.limit={type:'min',value:10};
 assert.equal(E.stage(g,0),'down');
 const ev=E.move(g,0,{type:'play',source:'down',ids:[replacement.id]});
 assert.equal(ev.type,'blind-fail');assert.equal(ev.erodedCount,1);
 assert.equal(g.people[0].hand.length,1,'Final Duel burns the exposed failed card');
 assert.equal(g.blindReveal.seat,0);
 assert.deepEqual(g.blindReveal.card,{kind:'number',rank:1,action:null});
 assert.equal(g.blindReveal.move,g.moves);
 assert.ok(g.blindReveal.expiresAt>Date.now());
 assert.equal(g.blindReveal.card.id,undefined);
 assert.equal(g.pile.length,0);E.invariant(g);
});
test('numeric groups cannot mix ranks; empty pile cannot be taken',()=>{
 const g=opened(),p=g.people[0];assert.throws(()=>E.move(g,0,{type:'take'}));
 const ids=p.hand.filter(c=>c.kind==='number').slice(0,2).map(c=>c.id);
 if(ids.length===2&&p.hand.find(c=>c.id===ids[0]).rank!==p.hand.find(c=>c.id===ids[1]).rank)
  assert.throws(()=>E.move(g,0,{type:'play',source:'hand',ids}));
 E.invariant(g);
});


test('strategic pickup offered despite playable cards in all card layers',()=>{
 for(const layer of ['hand','up','down']){
  const g=opened(3,1013),p=g.people[0];
  if(layer==='up'||layer==='down'){
   g.ashes.push(...g.stock.splice(0),...p.hand.splice(0));
   if(layer==='down')g.ashes.push(...p.up.splice(0));
  }
  const onPile=g.ashes.length?g.ashes.pop():g.stock.pop();
  g.pile.push(onPile);
  g.limit=null;
  assert.equal(E.stage(g,0),layer);
  const opts=E.options(g,0);
  assert.ok(opts.some(m=>m.type==='play'),'Play must remain an option');
  assert.ok(opts.some(m=>m.type==='take'),'Take must be offered with a playable card');
  const before=p.hand.length,n=g.pile.length;
  const move=E.move(g,0,{type:'take'});
  assert.equal(move.type,'take');assert.equal(move.count,n);
  assert.equal(p.hand.length,before+n);
  assert.equal(g.pile.length,0);assert.equal(g.turn,1);
  assert.equal(p.pickups,1);E.invariant(g);
 }
});
test('strategic pickup clears number limit, SNAP invitation and finishes the turn',()=>{
 const g=opened(2,2721);
 g.pile.push(g.stock.pop());g.limit={type:'min',value:1};
 g.slamOpen=true;g.followUp={seat:1,rank:1,ids:[],expiresAt:Date.now()-100};
 const n=g.pile.length,hand=g.people[0].hand.length;
 E.move(g,0,{type:'take'});
 assert.equal(g.pile.length,0);assert.equal(g.people[0].hand.length,hand+n);
 assert.equal(g.limit,null);assert.equal(g.followUp,null);
 assert.equal(g.slamOpen,false);assert.equal(g.turn,1);E.invariant(g);
});
test('strategic pickup unavailable when empty, outside turn or awaiting DUMP',()=>{
 const g=opened(2,404);
 assert.ok(!E.options(g,0).some(m=>m.type==='take'));
 assert.throws(()=>E.move(g,0,{type:'take'}),/nonempty pile/);
 g.pile.push(g.stock.pop());
 assert.ok(E.options(g,0).some(m=>m.type==='take'));
 assert.throws(()=>E.move(g,1,{type:'take'}),/Not your turn/);
 g.pendingDump={seat:0,source:'hand',count:1};
 assert.ok(!E.options(g,0).some(m=>m.type==='take'));
 assert.throws(()=>E.move(g,0,{type:'take'}),/Choose the DUMP recipient/);
 g.pendingDump=null;E.invariant(g);
});
test('random bot does not pick up voluntarily when it can play',()=>{
 const g=opened(2,501);
 g.pile.push(g.stock.pop());g.limit=null;
 assert.ok(E.options(g,0).some(o=>o.type==='take'));
 for(let i=0;i<30;i++)assert.notEqual(E.choose(g,0,'random').type,'take');
 E.invariant(g);
});
test('10 is an ordinary number; 5 DOWN reverses the numeric limit',()=>{
 const a=E.deck();assert.equal(a.filter(c=>c.kind==='number').length,40);
 assert.deepEqual(E.ACTIONS,{reset:4,ghost:4,skip:4,burn:4,dump:2});
 const g=opened(),ten=inject(g,0,'hand',c=>c.kind==='number'&&c.rank===10);
 g.limit={type:'min',value:9};
 const before=g.ashes.length;
 const event=E.move(g,0,{type:'play',source:'hand',ids:[ten.id]});
 assert.equal(event.burned,false);assert.equal(event.reason,'number');
 assert.equal(g.ashes.length,before);assert.equal(g.turn,1);
 assert.equal(g.limit.value,10);assert.equal(E.topRun(g).rank,10);
 g.limit={type:'under'};
 assert.equal(E.isLegal(g,{kind:'number',rank:10}),false);
 assert.equal(E.isLegal(g,{kind:'number',rank:4}),true);
 E.invariant(g);
});
test('BURN is an independent special, removes the entire pile and immediately replays',()=>{
 for(const players of [2,3,5]){
  const g=opened(players,71),burn=inject(g,0,'hand',c=>c.action==='burn');
  const cards=[extract(g,c=>c.rank===7),extract(g,c=>c.rank===8)];
  g.pile.push(...cards);g.limit={type:'min',value:8};
  const prevAsh=g.ashes.length;
  const ev=E.move(g,0,{type:'play',source:'hand',ids:[burn.id]});
  assert.equal(ev.burned,true);assert.equal(ev.reason,'burn');
  assert.equal(g.pile.length,0);assert.equal(g.ashes.length,prevAsh+3);
  assert.equal(g.limit,null);assert.equal(g.turn,0);E.invariant(g);
 }
});
test('DUMP targets any active rival, preserving the actor repeat turn',()=>{
 for(const players of [2,3,5]){
  const g=opened(players,93),dump=inject(g,0,'hand',c=>c.action==='dump');
  g.pile.push(extract(g,c=>c.kind==='number'&&c.rank===8),extract(g,c=>c.kind==='number'&&c.rank===9));
  g.limit={type:'min',value:9};g.slamOpen=true;
  const target=players===2?1:players-1;
  const other=g.people[target].hand.find(c=>c.action==='dump');if(other){g.people[target].hand=g.people[target].hand.filter(c=>c.id!==other.id);g.stock.push(other)}
  const before=g.people[target].hand.length,ashes=g.ashes.length;
  const ev=E.move(g,0,{type:'play',source:'hand',ids:[dump.id],target});
  assert.equal(ev.action,'dump');assert.equal(ev.target,target);assert.equal(ev.takenCount,2);
  assert.equal(ev.burned,false);assert.equal(g.people[target].hand.length,before+2);
  assert.ok(!g.people[target].hand.some(c=>c.id===dump.id),'DUMP must burn, never enter the rival hand');
  assert.ok(g.ashes.some(c=>c.id===dump.id),'DUMP is permanently removed');
  assert.equal(g.ashes.length,ashes+1);assert.equal(g.pile.length,0);
  assert.equal(g.limit,null);assert.equal(g.slamOpen,false);
  assert.equal(g.turn,0);E.invariant(g);
 }
});
test('DUMP cannot target self, finished player, or silently choose a rival',()=>{
 const g=opened(4,4242),dump=inject(g,0,'hand',c=>c.action==='dump');
 assert.throws(()=>E.move(g,0,{type:'play',source:'hand',ids:[dump.id]}),/Choose a DUMP target/);
 assert.throws(()=>E.move(g,0,{type:'play',source:'hand',ids:[dump.id],target:0}),/Invalid DUMP target/);
 assert.throws(()=>E.move(g,0,{type:'play',source:'hand',ids:[dump.id],target:99}),/Invalid DUMP target/);
 g.people[2].out=true;g.ashes.push(...g.people[2].hand.splice(0),...g.people[2].up.splice(0),...g.people[2].down.splice(0));
 assert.deepEqual(E.dumpTargets(g,0),[1,3]);
 assert.throws(()=>E.move(g,0,{type:'play',source:'hand',ids:[dump.id],target:2}),/Invalid DUMP target/);
 E.invariant(g);
});
test('Bot DUMP chooses a valid threat rather than blindly attacking next seat',()=>{
 const g=opened(4,4526);
 g.ashes.push(...g.people[2].hand.splice(0,2));
 assert.equal(E.botDumpTarget(g,0),2);
 g.people[2].out=true;
 g.ashes.push(...g.people[2].hand.splice(0),...g.people[2].up.splice(0),...g.people[2].down.splice(0));
 assert.ok(E.dumpTargets(g,0).every(i=>i!==2));
 assert.ok(E.botDumpTarget(g,0)!==0);E.invariant(g);
});
test('Blind DUMP reveals first, then pauses until chosen target resolves',()=>{
 const g=opened(4,4277),dump=inject(g,0,'down',c=>c.action==='dump');
 g.ashes.push(...g.stock.splice(0),...g.people[0].hand.splice(0),...g.people[0].up.splice(0));
 g.pile.push(extract(g,c=>c.kind==='number'));
 assert.equal(E.stage(g,0),'down');
 const started=E.move(g,0,{type:'play',source:'down',ids:[dump.id]});
 assert.equal(started.type,'dump-pending');assert.equal(g.moves,0);
 assert.equal(g.pendingDump.seat,0);assert.equal(E.options(g,0).length,0);
 assert.equal(E.slamOptions(g,1).length,0);
 assert.throws(()=>E.move(g,1,{type:'take'}),/Choose the DUMP recipient/);
 assert.throws(()=>E.resolveDump(g,0,0),/Invalid DUMP target/);
 assert.throws(()=>E.resolveDump(g,1,3),/No DUMP awaiting/);
 const other=g.people[3].hand.find(c=>c.action==='dump');if(other){g.people[3].hand=g.people[3].hand.filter(c=>c.id!==other.id);g.ashes.push(other)}
 const before=g.people[3].hand.length;
 const result=E.resolveDump(g,0,3);
 assert.equal(result.target,3);assert.equal(result.takenCount,1);
 assert.equal(g.people[3].hand.length,before+1);
 assert.equal(g.pendingDump,null);assert.equal(g.turn,0);
 assert.ok(g.ashes.some(c=>c.id===dump.id));E.invariant(g);
});
test('SLAM on a run of tens still burns and grants the interrupter the next turn',()=>{
 const g=opened(3,89),four=Array.from({length:4},()=>extract(g,c=>c.kind==='number'&&c.rank===10));
 g.pile.push(...four.slice(0,3));
 const prior=g.people[2].hand.pop();if(prior)g.stock.push(prior);g.people[2].hand.push(four[3]);
 g.limit={type:'min',value:10};g.slamOpen=true;g.turn=0;
 const slam=E.slamOptions(g,2)[0];assert.ok(slam);
 const ev=E.move(g,2,slam);
 assert.equal(ev.burned,true);assert.equal(ev.reason,'slam');
 assert.equal(g.ashes.length,4);assert.equal(g.pile.length,0);assert.equal(g.turn,2);
 E.invariant(g);
});

test('matching number freshly drawn can SNAP immediately, even when another player is next',()=>{
 const g=opened(2,911);
 const played=inject(g,0,'hand',c=>c.kind==='number'&&c.rank===6);
 const drawn=extract(g,c=>c.kind==='number'&&c.rank===6&&c.id!==played.id);
 g.stock.push(drawn); // force a matching top-deck draw without changing total card count
 const ev=E.move(g,0,{type:'play',source:'hand',ids:[played.id]});
 assert.equal(ev.drawnCount,1);
 assert.equal(g.turn,1);
 const snap=E.followUpOptions(g,0)[0];assert.ok(snap);
 assert.deepEqual(snap.ids,[drawn.id]);
 const follow=E.move(g,0,snap);assert.equal(follow.type,'followup');
 assert.equal(follow.reason,'snap');
 assert.equal(g.turn,1,'next player stays the same after non-burning SNAP');
 assert.equal(g.pile.length,2);
 E.invariant(g);
});
test('matching drawn SNAP is lost when the next player completes a move',()=>{
 const g=opened(2,913);
 const played=inject(g,0,'hand',c=>c.kind==='number'&&c.rank===4);
 g.stock.push(extract(g,c=>c.kind==='number'&&c.rank===4&&c.id!==played.id));
 E.move(g,0,{type:'play',source:'hand',ids:[played.id]});
 const snap=E.followUpOptions(g,0)[0];assert.ok(snap);
 const other=E.options(g,1)[0];assert.ok(other);
 E.move(g,1,other);
 assert.equal(E.followUpOptions(g,0).length,0);
 assert.throws(()=>E.move(g,0,snap),/Illegal follow-up/);
 E.invariant(g);
});
test('last hand number joins matching face-up card after stock empties',()=>{
 const g=opened(2,915);
 g.ashes.push(...g.people[0].hand.splice(0));
 const hand=extract(g,c=>c.kind==='number'&&c.rank===7),up=extract(g,c=>c.kind==='number'&&c.rank===7&&c.id!==hand.id);
 g.people[0].hand.push(hand);g.people[0].up.push(up);g.ashes.push(...g.stock.splice(0));
 const combo=E.options(g,0).find(x=>x.source==='hand'&&x.ids.length===2&&x.ids.includes(hand.id)&&x.ids.includes(up.id));
 assert.ok(combo,'bridge move appears in legal options');
 E.move(g,0,combo);
 assert.ok(!g.people[0].up.some(c=>c.id===up.id),'matched exposed card was played');
 assert.ok(!g.people[0].hand.some(c=>c.id===hand.id));
 E.invariant(g);
});
test('face-up bridge is illegal until stock is completely gone',()=>{
 const g=opened(2,917);
 g.ashes.push(...g.people[0].hand.splice(0));
 const hand=extract(g,c=>c.kind==='number'&&c.rank===7),up=extract(g,c=>c.kind==='number'&&c.rank===7&&c.id!==hand.id);
 g.people[0].hand.push(hand);g.people[0].up.push(up);
 const forbidden={type:'play',source:'hand',ids:[hand.id,up.id]};
 assert.ok(!E.options(g,0).some(x=>x.ids?.includes(up.id)));
 assert.throws(()=>E.move(g,0,forbidden));
 E.invariant(g);
});

test('a freshly drawn matching rank can be SNAPped before the next turn',()=>{
 const g=opened(2,230),rank=6,z=[g.stock,g.pile,g.ashes,...g.people.flatMap(p=>[p.hand,p.up,p.down])];
 const ids=E.deck().filter(c=>c.rank===rank).slice(0,2).map(c=>c.id);
 const put=(a,i,id)=>{const b=z.find(v=>v.some(c=>c.id===id)),j=b.findIndex(c=>c.id===id),old=a[i];a[i]=b[j];b[j]=old};
 put(g.people[0].hand,0,ids[0]);put(g.stock,g.stock.length-1,ids[1]);
 E.move(g,0,{type:'play',source:'hand',ids:[ids[0]]});assert.equal(g.turn,1);
 const snap=E.followUpOptions(g,0)[0];assert.ok(snap);assert.deepEqual(snap.ids,[ids[1]]);
 E.move(g,0,snap);assert.equal(E.topRun(g).count,2);E.invariant(g);
 g.followUp={seat:0,rank,ids:[ids[1]],expiresAt:Date.now()-1};
 assert.equal(E.followUpOptions(g,0).length,0);
});
test('last hand and matching face-up cards can be played together',()=>{
 const g=opened(2,49),p=g.people[0],z=[g.stock,g.pile,g.ashes,...g.people.flatMap(x=>[x.hand,x.up,x.down])];
 const ids=E.deck().filter(c=>c.rank===7).slice(0,2).map(c=>c.id);
 const put=(a,i,id)=>{const b=z.find(v=>v.some(c=>c.id===id)),j=b.findIndex(c=>c.id===id),old=a[i];a[i]=b[j];b[j]=old};
 put(p.hand,0,ids[0]);put(p.up,0,ids[1]);g.ashes.push(...g.stock.splice(0),...p.hand.splice(1));
 E.invariant(g);const combo=E.options(g,0).find(o=>o.ids?.length===2&&ids.every(id=>o.ids.includes(id)));assert.ok(combo);
 const event=E.move(g,0,combo);assert.equal(event.bridgeCount,1);
 assert.equal(p.hand.length,0);assert.ok(!p.up.some(c=>c.id===ids[1]));E.invariant(g);
});
test('automatic SLAM catches four of a kind even when the top run is closed',()=>{
 const g=opened(2,3207),four=Array.from({length:4},()=>extract(g,c=>c.kind==='number'&&c.rank===8));
 g.stock.push(...g.people[1].hand.splice(0));g.people[1].hand.push(...four);
 g.pile.push(extract(g,c=>c.kind==='number'&&c.rank===2));
 g.turn=0;g.slamOpen=false; // A special card can close the top-run SLAM window.
 assert.equal(E.autoSlam(g,'greedy',1),null,'excluded seat cannot interrupt');
 const event=E.autoSlam(g,'greedy',0);
 assert.equal(event?.reason,'slam','bot must recognize the independent four-card SLAM');
 assert.equal(event.burned,true);assert.equal(g.pile.length,0);assert.equal(g.turn,1);
 E.invariant(g);
 const empty=opened(2,3210);empty.slamOpen=false;
 assert.equal(E.autoSlam(empty),null,'no SLAM on an empty pile');
});

test('bots select face-down positions without inspecting hidden card values',()=>{
 for(let seed=1;seed<=32;seed++){
  const g=E.create({seed,players:2});
  E.start(g);
  g.ashes.push(...g.stock.splice(0),...g.people[0].hand.splice(0),...g.people[0].up.splice(0));
  E.invariant(g);
  const reversed=structuredClone(g);
  reversed.people[0].down.reverse();
  const a=E.choose(g,0,'greedy'),b=E.choose(reversed,0,'greedy');
  assert.equal(a.type,'play');assert.equal(a.source,'down');
  assert.equal(g.people[0].down.findIndex(c=>c.id===a.ids[0]),
   reversed.people[0].down.findIndex(c=>c.id===b.ids[0]),
   'down-card selection must be independent of its hidden face');
  E.invariant(g);E.invariant(reversed);
 }
});
test('seeded bots conserve every card across whole games for 2–5 players',()=>{
 for(let players=2;players<=5;players++)for(let seed=1;seed<=16;seed++){
  const g=E.create({players,seed});g.people.forEach(p=>E.autoSetup(g,p.seat));E.start(g);
  while(g.phase==='play'&&g.moves<1100){
   if(g.pendingDump)E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));
   else if(!E.autoSlam(g))E.move(g,g.turn,E.choose(g,g.turn,['greedy','saver','random'][g.turn%3]));
  }
  E.invariant(g);
  if(g.phase==='over'){assert.equal(g.people.filter(p=>!p.out).length,1);assert.ok(g.loser!==null)}
 }
});
test('Counter Dump returns only transferred cards, spends both cards and grants recipient next turn',()=>{
 for(const players of [2,3,4,5]){
  const g=opened(players,441),target=players-1,a=inject(g,0,'hand',c=>c.id===50),b=inject(g,target,'hand',c=>c.id===51);
  g.pile.push(extract(g,c=>c.kind==='number'),extract(g,c=>c.kind==='number'));
  const ids=g.pile.map(c=>c.id),original=g.people[target].hand.filter(c=>c.id!==b.id).map(c=>c.id);
  E.move(g,0,{type:'play',source:'hand',ids:[a.id],target});
  assert.equal(g.turn,target);assert.ok(g.pendingCounter);
  assert.throws(()=>E.move(g,0,{type:'counter-pass'}),/Only the DUMP recipient/);
  assert.throws(()=>E.move(g,target,{type:'counter-dump',source:'hand',ids:[a.id]}),/Invalid counter card/);
  const choice=E.options(g,target)[0],event=E.move(g,target,choice);
  assert.equal(event.type,'counter-dump');assert.equal(g.turn,target);assert.equal(g.pendingCounter,null);
  assert.ok(ids.every(id=>g.people[0].hand.some(c=>c.id===id)));
  assert.ok(original.every(id=>g.people[target].hand.some(c=>c.id===id)));
  assert.ok(g.ashes.some(c=>c.id===a.id)&&g.ashes.some(c=>c.id===b.id));
  assert.throws(()=>E.move(g,target,choice));E.invariant(g);
 }
});
test('Counter Dump pass retains the pile and restores original repeat turn',()=>{
 const g=opened(2,442),a=inject(g,0,'hand',c=>c.id===50),b=inject(g,1,'hand',c=>c.id===51);
 const card=extract(g,c=>c.kind==='number');g.pile.push(card);
 E.move(g,0,{type:'play',source:'hand',ids:[a.id]});
 E.move(g,1,{type:'counter-pass'});
 assert.equal(g.turn,0);assert.ok(g.people[1].hand.some(c=>c.id===card.id));assert.ok(g.people[1].hand.some(c=>c.id===b.id));E.invariant(g);
});
test('Counter Dump prevents premature round end when attacker plays their last card',()=>{
 const g=opened(2,443),a=inject(g,0,'hand',c=>c.id===50),b=inject(g,1,'hand',c=>c.id===51);
 g.ashes.push(...g.stock.splice(0),...g.people[0].up.splice(0),...g.people[0].down.splice(0));
 g.ashes.push(...g.people[0].hand.filter(c=>c.id!==a.id));g.people[0].hand=[a];
 const card=extract(g,c=>c.kind==='number');g.pile.push(card);
 E.move(g,0,{type:'play',source:'hand',ids:[a.id]});
 assert.equal(g.phase,'play');assert.equal(g.people[0].out,false);
 E.move(g,1,E.options(g,1)[0]);assert.equal(g.phase,'play');assert.equal(g.turn,1);assert.equal(g.people[0].hand[0].id,card.id);E.invariant(g);
});
test('Blind DUMP supports Counter Dump and gives the defender the turn',()=>{
 const g=opened(3,444),a=inject(g,0,'down',c=>c.id===50),b=inject(g,2,'hand',c=>c.id===51);
 g.ashes.push(...g.stock.splice(0),...g.people[0].hand.splice(0),...g.people[0].up.splice(0));
 const card=extract(g,c=>c.kind==='number');g.pile.push(card);
 assert.equal(E.move(g,0,{type:'play',source:'down',ids:[a.id]}).type,'dump-pending');
 E.resolveDump(g,0,2);assert.equal(g.turn,2);
 E.move(g,2,E.options(g,2)[0]);assert.equal(g.turn,2);assert.ok(g.people[0].hand.some(c=>c.id===card.id));E.invariant(g);
});
test('Counter Dump does not burn the Final Duel top card twice',()=>{
 const g=opened(2,445,'final-duel'),a=inject(g,0,'hand',c=>c.id===50),b=inject(g,1,'hand',c=>c.id===51);
 g.ashes.push(...g.stock.splice(0));
 const bottom=extract(g,c=>c.kind==='number'),top=extract(g,c=>c.kind==='number');g.pile.push(bottom,top);
 E.move(g,0,{type:'play',source:'hand',ids:[a.id]});
 assert.equal(g.pendingCounter.ids.length,1);const burned=g.ashes.length;
 E.move(g,1,E.options(g,1)[0]);assert.equal(g.ashes.length,burned+1);
 assert.ok(g.ashes.some(c=>c.id===top.id));assert.ok(g.people[0].hand.some(c=>c.id===bottom.id));assert.equal(g.turn,1);E.invariant(g);
});
function faceUpDefense({players=2,seed=446,attackFrom='hand',lastCard=false}={}){
 const g=opened(players,seed),target=players-1,a=inject(g,0,attackFrom,c=>c.id===50),b=inject(g,target,'up',c=>c.id===51),p=g.people[target];
 g.ashes.push(...g.stock.splice(0),...p.hand.splice(0));
 if(attackFrom==='down')g.ashes.push(...g.people[0].hand.splice(0),...g.people[0].up.splice(0));
 if(lastCard){g.ashes.push(...p.down.splice(0),...p.up.filter(c=>c.id!==b.id));p.up=[b]}
 const cards=[extract(g,c=>c.kind==='number'&&g.ashes.includes(c)),extract(g,c=>c.kind==='number'&&g.ashes.includes(c))];
 g.pile.push(...cards);E.invariant(g);
 return {g,target,a,b,p,ids:cards.map(c=>c.id)};
}
test('A face-up DUMP counters while the recipient plays from the face-up row',()=>{
 for(const attackFrom of ['hand','down'])for(const players of [2,3]){
  const {g,target,a,b,p,ids}=faceUpDefense({players,attackFrom}),others=p.up.filter(c=>c.id!==b.id).map(c=>c.id);
  const attack=E.move(g,0,{type:'play',source:attackFrom,ids:[a.id],...(attackFrom==='hand'?{target}:{})});
  if(attack.type==='dump-pending')E.resolveDump(g,0,target);
  assert.equal(g.turn,target);
  assert.deepEqual(E.options(g,target),[{type:'counter-dump',source:'up',ids:[b.id]},{type:'counter-pass'}]);
  assert.throws(()=>E.move(g,target,{type:'counter-dump',source:'hand',ids:[b.id]}),/Invalid counter card/);
  const kept=E.restore(E.serialize(g)),resumed=E.restore(E.serialize(g));
  E.move(kept,target,{type:'counter-pass'});
  assert.equal(kept.turn,0);assert.ok(kept.people[target].up.some(c=>c.id===b.id));
  const event=E.move(resumed,target,E.options(resumed,target)[0]);
  assert.equal(event.source,'up');assert.equal(event.takenCount,ids.length);assert.equal(resumed.turn,target);
  assert.ok(ids.every(id=>resumed.people[0].hand.some(c=>c.id===id)));
  assert.deepEqual(resumed.people[target].hand,[]);assert.deepEqual(resumed.people[target].up.map(c=>c.id),others);
  assert.ok(resumed.ashes.some(c=>c.id===b.id));E.invariant(resumed);
 }
});
test('Countering with the last face-up card finishes the round for the recipient',()=>{
 const {g,target,a}=faceUpDefense({lastCard:true});
 E.move(g,0,{type:'play',source:'hand',ids:[a.id]});
 E.move(g,target,E.options(g,target)[0]);
 assert.equal(g.people[target].out,true);assert.equal(g.phase,'over');assert.equal(g.loser,0);E.invariant(g);
});
test('A face-up DUMP stays locked while the recipient still has a hand, and blind DUMP never counters',()=>{
 for(const row of ['up','down']){
  const g=opened(2,447),a=inject(g,0,'hand',c=>c.id===50);inject(g,1,row,c=>c.id===51);
  if(row==='down')g.ashes.push(...g.stock.splice(0),...g.people[1].hand.splice(0),...g.people[1].up.splice(0));
  g.pile.push(extract(g,c=>c.kind==='number'));
  E.move(g,0,{type:'play',source:'hand',ids:[a.id]});
  assert.equal(g.pendingCounter,null);assert.equal(g.turn,0);E.invariant(g);
 }
});
console.log('PILEHEAD engine: '+checks+' test groups passed');
