/* PILEHEAD/STACK · deterministic physical-card engine.
   Official 58-card rules: 40 numbers (5 DOWN) + 18 independent actions.
   All information lives in state; rendering never determines legality. */
'use strict';
const createBotPolicy=require('./bots');
const createSnapshotCodec=require('./snapshot');
// Each engine instance owns its clock; randomness remains in serialized game state.
function createEngine({now=()=>Date.now()}={}){
 if(typeof now!=='function')throw new TypeError('now must be a function');
const VERSION='pilehead-1.8.0',LEGACY_VERSION='pilehead-1.7.0',EXPERIMENTAL_VERSION='pilehead-under-five-0.1',DECK_SIZE=58,ACTIONS={reset:4,ghost:4,skip:4,burn:4,dump:2};
const LEGACY_ACTIONS={reset:2,ghost:2,under:2,skip:2,burn:4,dump:2};
const downFiveVersion=v=>v===VERSION||v===EXPERIMENTAL_VERSION;
const currentMechanics=v=>downFiveVersion(v)||v===LEGACY_VERSION;
function assert(ok,message){if(!ok)throw new Error(message)}
function random(g){g.rng=(Math.imul(g.rng,1664525)+1013904223)>>>0;return g.rng/4294967296}
function shuffle(a,g){for(let i=a.length-1;i>0;i--){let j=Math.floor(random(g)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function deck(version=VERSION,ruleSet=downFiveVersion(version)?'under-five':'original'){const a=[];let id=0;for(let n=1;n<=10;n++)for(let k=0;k<4;k++)a.push({id:id++,kind:'number',rank:n});
 // Keep all original 52 card IDs intact for active rooms from older releases.
 // Additional BURN copies are IDs 52 and 53; DUMP stays at IDs 50 and 51.
 for(const [action,n] of Object.entries(LEGACY_ACTIONS))for(let k=0;k<(action==='burn'?2:n);k++)a.push({id:id++,kind:'action',action});
 if(currentMechanics(version)||version==='pilehead-1.6.0')for(let k=2;k<ACTIONS.burn;k++)a.push({id:id++,kind:'action',action:'burn'});
 if(ruleSet==='under-five'){assert(downFiveVersion(version),'5 DOWN rules version');for(const action of ['reset','ghost','skip'])for(let k=0;k<2;k++)a.push({id:id++,kind:'action',action});return a.filter(c=>c.action!=='under')}
 return a;
}
// The two-player edition leaves SKIP out of the deal, retaining original card IDs.
// Persist the choice so a room started on older rules keeps its full deck.
function effectiveDeck(g){return deck(g.version,g.ruleSet).filter(c=>!(g.omitSkip===true&&c.action==='skip'))}
function create({seed=20261113,players=4,endgameRule='classic',omitSkip=players===2,ruleSet='under-five'}={}){
 assert(['classic','final-duel'].includes(endgameRule),'Invalid endgame rule');
 assert(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,'Invalid seed');
 assert(Number.isInteger(players)&&players>=2&&players<=5,'2–5 players required');
 assert(['original','under-five'].includes(ruleSet),'Invalid rule set');
 const g={version:ruleSet==='under-five'?VERSION:LEGACY_VERSION,...(ruleSet==='under-five'?{ruleSet}:{}),endgameRule,omitSkip:omitSkip===true,seed,rng:(seed^0x53a2d18b)>>>0,phase:'setup',turn:0,
   moves:0,stock:[],pile:[],ashes:[],limit:null,slamOpen:false,pendingCounter:null,finishedOrder:[],
   loser:null,people:Array.from({length:players},(_,seat)=>({seat,hand:[],up:[],down:[],pickups:0,out:false})),
   events:[]};
 g.stock=shuffle(effectiveDeck(g),g);
 for(const area of ['down','up','hand'])for(let k=0;k<3;k++)for(const p of g.people)p[area].push(g.stock.pop());
 assert(count(g)===effectiveDeck(g).length,'Setup conservation failed');
 return g;
}
function count(g){return g.stock.length+g.pile.length+g.ashes.length+
 g.people.reduce((n,p)=>n+p.hand.length+p.up.length+p.down.length,0)}
function invariant(g){const expected=effectiveDeck(g),byId=new Map(expected.map(c=>[c.id,c]));
  assert(g.ruleSet===undefined||g.ruleSet==='original'||g.ruleSet==='under-five','Invalid rule set');
 assert((g.ruleSet==='under-five')===downFiveVersion(g.version),'Rules version mismatch');
 assert(g.version!==EXPERIMENTAL_VERSION||g.publicMatch!==true,'Historical experimental private rules only');
  assert(g.omitSkip===undefined||typeof g.omitSkip==='boolean','Invalid deck setting');
 assert(g.endgameRule===undefined||g.endgameRule==='classic'||g.endgameRule==='final-duel',
   'Invalid endgame rule');
 assert(count(g)===expected.length,'Card conservation failed: '+count(g));
 const cards=[...g.stock,...g.pile,...g.ashes,...g.people.flatMap(p=>[...p.hand,...p.up,...p.down])];
 const ids=cards.map(c=>c.id);
 assert(new Set(ids).size===expected.length,'Duplicate card identity');
 assert(cards.every(c=>{const ref=byId.get(c.id);return !!ref&&c.kind===ref.kind&&c.rank===ref.rank&&c.action===ref.action}), 'Invalid card identity');
 assert(g.people.every(p=>!(p.out&&(p.hand.length||p.up.length||p.down.length))),'Finished player has cards');
 return true;
}
function stage(g,seat){const p=g.people[seat];assert(p,'Unknown seat');
 return p.hand.length||g.stock.length?'hand':p.up.length?'up':p.down.length?'down':'out'}
function start(g){
 assert(g.phase==='setup','Game already started');
 const seat=Number.isInteger(g.starterSeat)?g.starterSeat:0;
 assert(seat>=0&&seat<g.people.length,'Invalid starting seat');
 g.phase='play';g.turn=seat;g.starterSeat=seat;
 g.starterReason=g.starterReason==='winner'?'winner':'draw';
 g.startedAt=now();
 return g;
}
function swap(g,seat,handId,upId){assert(g.phase==='setup','Swaps only during setup');
 const p=g.people[seat],a=p?.hand.findIndex(c=>c.id===handId),b=p?.up.findIndex(c=>c.id===upId);
 assert(a>=0&&b>=0,'Invalid setup swap');[p.hand[a],p.up[b]]=[p.up[b],p.hand[a]];return g}
function autoSetup(g,seat){
 const p=g.people[seat];assert(g.phase==='setup','Setup already finished');
 const value=c=>c.kind==='action'?({dump:30,burn:28,reset:25,ghost:16,skip:12,under:10}[c.action]):c.rank;
 const nine=[...p.hand,...p.up].sort((a,b)=>value(b)-value(a));
 p.up=nine.slice(0,3);p.hand=nine.slice(3);return g;
}
function next(g,seat){for(let k=1;k<=g.people.length;k++){const i=(seat+k)%g.people.length;if(!g.people[i].out)return i}return seat}
function skipTurnPath(g,seat,count){
 const skippedSeats=[];
 for(let i=0;i<count;i++){seat=next(g,seat);skippedSeats.push(seat)}
 return {skippedSeats,nextSeat:next(g,seat)};
}
function dumpTargets(g,seat){return g.people.filter(p=>!p.out&&p.seat!==seat).map(p=>p.seat)}
function botDumpTarget(g,seat){const targets=dumpTargets(g,seat);
 assert(targets.length>0,'No DUMP recipient');
 // Attack the rival who is closest to going out, not always the next seat.
 return targets.sort((a,b)=>{
  const remaining=i=>g.people[i].hand.length+g.people[i].up.length+g.people[i].down.length;
  return remaining(a)-remaining(b)||a-b;
 })[0];
}
function withBotTarget(g,seat,choice){if(choice?.type!=='play'||choice.source==='down')return choice;
 const card=g.people[seat][choice.source]?.find(c=>c.id===choice.ids?.[0]);
 return card?.action==='dump'?{...choice,target:botDumpTarget(g,seat)}:choice;
}
function finish(g){for(const p of g.people){if(!p.out&&!p.hand.length&&!p.up.length&&!p.down.length){
 p.out=true;g.finishedOrder.push(p.seat)}}const alive=g.people.filter(p=>!p.out);
 if(alive.length<=1){g.phase='over';g.loser=alive[0]?.seat??null;g.slamOpen=false;return true}return false}
function isLegal(g,c){if(c.kind==='action')return true;
 // Historical UNDER is independent; official 5 DOWN is a conditional number.
 if(g.limit?.type==='under')return c.rank<=(g.ruleSet==='under-five'?5:4);
 if(g.limit?.type==='min')return c.rank>=g.limit.value;
 return true;
}
function finalHandBridge(g,seat){
 const p=g.people[seat];
 if(!p||g.stock.length||!p.hand.length||p.hand.length>=4||stage(g,seat)!=='hand')return null;
 const first=p.hand[0];
 if(!p.hand.every(c=>c.kind===first.kind&&
  (first.kind==='number'?c.rank===first.rank:c.action===first.action)))return null;
 const matching=p.up.filter(c=>c.kind===first.kind&&
  (first.kind==='number'?c.rank===first.rank:c.action===first.action));
 return matching.length?{hand:p.hand,up:matching,kind:first.kind,rank:first.rank,action:first.action}:null;
}
function options(g,seat){if(g.phase!=='play'||g.pendingDump||g.turn!==seat)return[];
 if(g.pendingCounter)return counterOptions(g,seat);
 const p=g.people[seat],s=stage(g,seat);if(s==='down')return [
  ...p.down.map(c=>({type:'play',ids:[c.id],source:'down'})),
  ...(g.pile.length?[{type:'take'}]:[])
 ];
 const cards=p[s],legal=cards.filter(c=>isLegal(g,c)),opts=[];
 // Every subset is legal, not only the first copy of a rank or action.
 // In particular, the second identical action card must be playable alone.
 const seen=new Set();
 for(const c of legal){
  const key=c.kind==='number'?'n'+c.rank:'a'+c.action;
  if(seen.has(key))continue;seen.add(key);
  const same=legal.filter(x=>x.kind===c.kind&&
    (c.kind==='number'?x.rank===c.rank:x.action===c.action));
  // A physical deck has at most four copies of a rank or BURN, and two of any other action.
  for(let mask=1;mask<(1<<same.length);mask++){
   const ids=same.filter((_,i)=>mask&(1<<i)).map(x=>x.id);
   opts.push({type:'play',source:s,ids});
  }
 }
 // The final homogeneous hand (one or more matching copies) may combine
 // with matching face-up cards once the stock is empty.
 const bridge=s==='hand'?finalHandBridge(g,seat):null;
 if(bridge&&isLegal(g,bridge.hand[0])){
  for(let mask=1;mask<(1<<bridge.up.length);mask++){
   const extra=bridge.up.filter((_,i)=>mask&(1<<i));
   if(extra.length+bridge.hand.length<=4)
    opts.push({type:'play',source:'hand',ids:[...bridge.hand,...extra].map(c=>c.id)});
  }
 }
 // Taking the existing pile is a strategic option on every normal turn,
 // including when the player could legally play a card.
 if(g.pile.length)opts.push({type:'take'});
 return opts;
}
function sameFace(a,b){return !!a&&!!b&&a.kind===b.kind&&(a.kind==='number'?a.rank===b.rank:a.action===b.action)}
function topRun(g){if(g.ruleSet==='under-five'){const top=g.pile.at(-1);let count=0;for(let i=g.pile.length-1;i>=0&&sameFace(g.pile[i],top);i--)count++;return {rank:top?.rank??null,action:top?.action??null,count}}
 let n=0,rank=null;for(let i=g.pile.length-1;i>=0;i--){
 const c=g.pile[i];if(c.kind!=='number'||rank!==null&&rank!==c.rank)break;
 rank=c.rank;n++;
 }return{rank,count:n};
}
function slamOptions(g,seat){if(g.phase!=='play'||g.pendingDump||g.pendingCounter||g.people[seat]?.out||!g.pile.length)return[];
 const s=stage(g,seat);if(s==='down'||s==='out')return[];
 const held=g.people[seat][s];
 // A complete four-of-a-kind can interrupt the table even without a top-rank match.
 // It is always burned; never depend on the opponent's hidden hand.
 const match=(a,b)=>sameFace(a,b)&&(a.kind==='number'||g.ruleSet==='under-five');
 const four=held.find(c=>held.filter(x=>match(x,c)).length===4);
 if(four)return [{type:'slam',source:s,ids:held.filter(c=>match(c,four)).map(c=>c.id)}];
 const bridge=s==='hand'?finalHandBridge(g,seat):null;
 // Four matching cards across the entire final hand and face-up row can
 // interrupt the table even when that number isn't the current pile rank.
 if(bridge&&(bridge.kind==='number'||g.ruleSet==='under-five')&&bridge.hand.length+bridge.up.length>=4){
  return [{type:'slam',source:'hand',ids:[...bridge.hand,...bridge.up.slice(0,4-bridge.hand.length)].map(c=>c.id)}];
 }
 if(!g.slamOpen)return[];
 const top=topRun(g),need=4-top.count;
 if(top.count===0||need<=0)return[];
 const eligible=held.filter(c=>match(c,g.pile.at(-1)));
 if(eligible.length>=need)return[{type:'slam',source:s,ids:eligible.slice(0,need).map(c=>c.id)}];
 if(bridge&&match(bridge.hand[0],g.pile.at(-1))&&bridge.hand.length<need&&
   bridge.hand.length+bridge.up.length>=need){
  return [{type:'slam',source:'hand',ids:[...bridge.hand,...bridge.up.slice(0,need-bridge.hand.length)].map(c=>c.id)}];
 }
 return [];
}
function followUpOptions(g,seat){
 if(g.phase!=='play'||g.pendingDump||g.pendingCounter||!g.followUp||g.followUp.seat!==seat||g.people[seat]?.out)return[];
 // SNAP is a natural race: the opportunity remains until the next move commits.
 const {rank,ids}=g.followUp,held=g.people[seat].hand.filter(c=>ids.includes(c.id)&&c.kind==='number'&&c.rank===rank);
 if(!held.length||topRun(g).rank!==rank)return[];
 return [{type:'followup',source:'hand',ids:held.map(c=>c.id)}];
}
// Optional Final Duel (OFF by default): once the stock is empty and only two players remain,
// the visible top card burns on any pickup, then the rest go to the recipient.
// Earlier rules versions continue unchanged for existing games and room codes.
function finalDuelActive(g){
 return currentMechanics(g.version)&&g.endgameRule==='final-duel'&&!g.stock.length&&g.people.filter(p=>!p.out).length===2;
}
function collectPile(g,target){
 assert(g.people[target]&&!g.people[target].out,'Invalid pile recipient');
 const offeredCount=g.pile.length;
 let erodedCount=0;
 if(offeredCount&&finalDuelActive(g)){
  g.ashes.push(g.pile.pop());erodedCount=1;
 }
 const takenCount=g.pile.length;
 g.people[target].hand.push(...g.pile.splice(0));
 g.people[target].pickups++;
 return {offeredCount,takenCount,erodedCount};
}
// The recipient may spend a DUMP they could already play before the pile arrived: from
// hand, or from the face-up row once hand and stock are empty. Blind cards never count.
// Call before collectPile(); the received cards change the recipient's active layer.
function counterCard(g,target){
 const source=stage(g,target);
 if(source!=='hand'&&source!=='up')return null;
 const card=g.people[target][source].find(c=>c.action==='dump');
 return card?{cardId:card.id,source}:null;
}
// Counters saved before face-up support have no source and always came from hand.
const counterSource=c=>c.source??'hand';
// Return only transferred cards, never the recipient's own.
function counterOptions(g,seat){
 const c=g.pendingCounter;
 if(g.phase!=='play'||!c||c.seat!==seat||g.turn!==seat)return [];
 return [{type:'counter-dump',source:counterSource(c),ids:[c.cardId]},{type:'counter-pass'}];
}
function offerCounter(g,attacker,target,pileIds,defense){
 if(!currentMechanics(g.version)||!defense||!pileIds.length)return false;
 const received=new Set(g.people[target].hand.map(c=>c.id));
 const ids=pileIds.filter(id=>received.has(id));
 if(!ids.length)return false;
 g.pendingCounter={seat:target,attacker,ids,...defense};
 g.turn=target;return true;
}
function resolveCounter(g,seat,choice){
 const c=g.pendingCounter;
 assert(c&&c.seat===seat&&g.turn===seat,'Only the DUMP recipient may respond');
 const counter=choice.type==='counter-dump';
 assert(counter||choice.type==='counter-pass','Resolve Counter Dump first');
 const p=g.people[seat],attacker=g.people[c.attacker];
 const source=counterSource(c);
 let drawnCount=0;
 if(counter){
  assert(choice.source===source&&sameIds(choice.ids,[c.cardId]),'Invalid counter card');
  const card=p[source].find(x=>x.id===c.cardId&&x.action==='dump');
  const transferred=c.ids.map(id=>p.hand.find(x=>x.id===id));
  assert(card&&transferred.every(Boolean)&&!c.ids.includes(card.id),'Counter cards unavailable');
  const removed=new Set([...c.ids,card.id]);
  p.hand=p.hand.filter(x=>!removed.has(x.id));
  if(source==='up')p.up=p.up.filter(x=>x.id!==card.id);
  g.ashes.push(card);
  attacker.hand.push(...transferred);attacker.pickups++;
  while(p.hand.length<3&&g.stock.length){p.hand.push(g.stock.pop());drawnCount++}
 }
 g.pendingCounter=null;g.moves++;
 const event=counter?{type:'counter-dump',seat,source,action:'dump',reason:'counter-dump',count:1,target:c.attacker,takenCount:c.ids.length,drawnCount,erodedCount:0,move:g.moves}:
  {type:'counter-pass',seat,reason:'counter-pass',count:0,move:g.moves};
 g.events.push(event);
 const nextActor=counter?seat:c.attacker;
 if(!finish(g))g.turn=g.people[nextActor].out?next(g,nextActor):nextActor;
 invariant(g);return event;
}
function take(g,seat){
 assert(g.pile.length>0,'Cannot take an empty pile');
 const pickup=collectPile(g,seat);
 g.limit=null;g.slamOpen=false;g.followUp=null;g.moves++;
 const event={type:'take',seat,count:pickup.offeredCount,
  takenCount:pickup.takenCount,erodedCount:pickup.erodedCount,move:g.moves};
 g.events.push(event);
 // The last illegal blind card can burn, leaving no cards to collect.
 const over=finish(g);
 if(!over)g.turn=next(g,seat);
 invariant(g);return event;
}
function move(g,seat,choice){
 assert(g.phase==='play','Game is not in progress');
 assert(!g.pendingDump,'Choose the DUMP recipient before another move');
 assert(g.people[seat]&&!g.people[seat].out,'Invalid player');
 if(g.pendingCounter)return resolveCounter(g,seat,choice||{});
 assert(choice&&['play','take','slam','followup'].includes(choice.type),'Invalid action');
 const isFollowup=choice.type==='followup',previousTurn=g.turn;
 if(isFollowup){
  const eligible=followUpOptions(g,seat)[0];
  assert(eligible&&choice.source==='hand'&&sameIds(choice.ids,eligible.ids),'Illegal follow-up');
 }else if(choice.type==='slam'){
  const eligible=slamOptions(g,seat)[0];
  assert(eligible&&choice.source===eligible.source&&sameIds(choice.ids,eligible.ids),'Illegal SLAM');
 }else assert(g.turn===seat,'Not your turn');
 if(!isFollowup)g.followUp=null;
 if(choice.type==='take'){
  assert(options(g,seat).some(o=>o.type==='take'),'Can only pick up a nonempty pile on your turn');
  return take(g,seat);
 }
 const p=g.people[seat],s=stage(g,seat);
 assert(s===choice.source,'Wrong card source');
 const ids=choice.ids;
 assert(Array.isArray(ids)&&ids.length>0&&ids.length<=4&&new Set(ids).size===ids.length,'Invalid card selection');
 const finalGroup=finalHandBridge(g,seat);
 const bridges=(choice.type==='play'||choice.type==='slam')&&s==='hand'&&finalGroup&&
  ids.some(id=>p.up.some(c=>c.id===id));
 const bridge=!!bridges;
 if(bridge)assert(finalGroup.hand.every(c=>ids.includes(c.id))&&
  ids.slice(0,finalGroup.hand.length).every((id,i)=>id===finalGroup.hand[i].id),
  'Final-hand combo must include the complete matching hand first');
 const cards=ids.map(id=>p[s].find(c=>c.id===id)||(bridge?p.up.find(c=>c.id===id):null));
 assert(cards.every(Boolean),'Selected card not owned');
 if(bridge)assert(cards.every(c=>c.kind===finalGroup.kind&&
  (c.kind==='number'?c.rank===finalGroup.rank:c.action===finalGroup.action)),
  'Bridge requires identical cards');
 if(choice.type==='play'){
  if(s==='down')assert(ids.length===1,'One blind card at a time');
  else{
   assert(cards.every(c=>isLegal(g,c)),'Card is not playable');
   assert(cards.length===1||cards.every(c=>c.kind===cards[0].kind&&
    (c.kind==='number'?c.rank===cards[0].rank:c.action===cards[0].action)),
    'Only identical numbers or identical actions together');
  }
 }
 const bridgedCount=bridge?ids.length-finalGroup.hand.length:0;
 const isDump=choice.type==='play'&&cards[0]?.kind==='action'&&cards[0]?.action==='dump';
 const validTargets=isDump?dumpTargets(g,seat):[];
 // Existing 1.2 rooms must finish with the rules they started with:
 // DUMP automatically targets the next active player. New 1.3 rooms can choose.
 const legacyDump=g.version==='pilehead-1.2.0';
 const selectedTarget=legacyDump?next(g,seat):
  choice.target===undefined&&validTargets.length===1?validTargets[0]:choice.target;
 if(isDump&&selectedTarget!==undefined)assert(validTargets.includes(selectedTarget),'Invalid DUMP target');
 if(isDump&&selectedTarget===undefined&&s!=='down')assert(false,'Choose a DUMP target');
 if(!isDump&&choice.target!==undefined)assert(false,'Unexpected target');
 // This face is public to all room members after a blind flip, even if
 // the player must immediately pick up the pile. Never expose the card ID.
 if(s==='down'&&choice.type==='play')g.blindReveal={
  seat,card:{kind:cards[0].kind,rank:cards[0].rank??null,action:cards[0].action??null},
  move:g.moves+1,expiresAt:now()+2200
 };
 p[s]=p[s].filter(c=>!ids.includes(c.id));
 if(bridge)p.up=p.up.filter(c=>!ids.includes(c.id));
 g.slamOpen=false;
 if(choice.type==='play'&&s==='down'&&!isLegal(g,cards[0])){
  g.pile.push(...cards);const ev=take(g,seat);ev.type='blind-fail';return ev;
 }
 const card=cards[0],dump=isDump;
 if(dump&&selectedTarget===undefined){
  // Reveal a blind DUMP before allowing the player to choose any live rival.
  g.ashes.push(...cards);
  g.pendingDump={seat,source:s,count:cards.length};
  g.followUp=null;g.slamOpen=false;
  invariant(g);
  return {type:'dump-pending',seat,source:s,count:cards.length};
 }
 // DUMP itself is spent immediately: only the pile already on the table is picked up.
 // Both DUMP copies burn if played together; each performs only one forced pickup.
 if(dump)g.ashes.push(...cards);
 else g.pile.push(...cards);
 let forcedTarget=null,forcedCount=0,erodedCount=0,counterIds=[],defense=null;
 if(dump){
  forcedTarget=selectedTarget;
  counterIds=g.pile.map(c=>c.id);
  defense=counterCard(g,forcedTarget);
  const pickup=collectPile(g,forcedTarget);
  forcedCount=pickup.takenCount;erodedCount=pickup.erodedCount;
  g.limit=null;g.slamOpen=false;
 }
 let burned=false,burnedCount=0,reason=choice.type==='slam'?'slam':isFollowup?'snap':'number';
 if(choice.type==='slam'){burned=true}
 else if(card.kind==='action'){
  reason=card.action;
  if(g.ruleSet==='under-five'&&!dump&&topRun(g).count>=4){burned=true;reason='four'}else if(g.ruleSet==='under-five'&&!dump&&card.action!=='burn')g.slamOpen=true;
  if(card.action==='reset')g.limit=null;
  if(card.action==='under')g.limit={type:'under'};
  if(card.action==='burn')burned=true;
  if(card.action==='skip'&&!burned)forcedTarget=next(g,seat);
  // DUMP has already forced the following player to collect the pile.
  // GHOST and SKIP preserve the active numeric/UNDER restriction.
 }else{
  g.limit=g.ruleSet==='under-five'&&card.rank===5?{type:'under'}:{type:'min',value:card.rank};
  burned=topRun(g).count>=4;
  if(burned)reason='four';
  else g.slamOpen=true;
 }
 if(burned){burnedCount=g.pile.length;g.ashes.push(...g.pile.splice(0));g.limit=null;g.slamOpen=false}
 // Only the cards physically drawn because of this numbered play may be snapped.
 // An opponent's subsequent move invalidates the invitation.
 const freshlyDrawn=[];
 if(s==='hand')while(p.hand.length<3&&g.stock.length){
  const drawn=g.stock.pop();p.hand.push(drawn);freshlyDrawn.push(drawn);
 }
 g.followUp=!burned&&card.kind==='number'?
  (freshlyDrawn.some(c=>c.kind==='number'&&c.rank===card.rank)?
   {seat,rank:card.rank,ids:freshlyDrawn.filter(c=>c.kind==='number'&&c.rank===card.rank).map(c=>c.id)}:null):null;
 g.moves++;const event={type:choice.type,seat,source:s,reason,count:cards.length,burned,burnedCount,
  rank:card.rank??null,action:card.action??null,target:forcedTarget,takenCount:forcedCount,erodedCount,drawnCount:freshlyDrawn.length,bridgeCount:bridgedCount,
  move:g.moves};
 g.events.push(event);
 if(dump&&offerCounter(g,seat,forcedTarget,counterIds,defense)){invariant(g);return event}
 const over=finish(g);
 // Derive the public cue and the new turn from the same authoritative
 // walk, after finish() has removed any newly eliminated seats.
 const skipPath=!burned&&!isFollowup&&card.action==='skip'
  ? over?{skippedSeats:[],nextSeat:null}:skipTurnPath(g,seat,cards.length)
  : null;
 if(skipPath)event.skippedSeats=skipPath.skippedSeats;
 if(!over)g.turn=burned||dump?(!p.out?seat:next(g,seat)):
  isFollowup?previousTurn:skipPath?skipPath.nextSeat:next(g,seat);
 if(over)g.followUp=null;
 invariant(g);return event;
}
function resolveDump(g,seat,target){
 assert(g.phase==='play'&&g.pendingDump?.seat===seat,'No DUMP awaiting your decision');
 assert(dumpTargets(g,seat).includes(target),'Invalid DUMP target');
 const pending=g.pendingDump;g.pendingDump=null;
 const counterIds=g.pile.map(c=>c.id),defense=counterCard(g,target);
 const pickup=collectPile(g,target);
 const takenCount=pickup.takenCount,erodedCount=pickup.erodedCount;
 g.limit=null;g.slamOpen=false;g.followUp=null;
 g.moves++;
 const event={type:'play',seat,source:pending.source,reason:'dump',count:pending.count,
  burned:false,burnedCount:0,rank:null,action:'dump',target,takenCount,erodedCount,drawnCount:0,bridgeCount:0,move:g.moves};
 g.events.push(event);
 if(offerCounter(g,seat,target,counterIds,defense)){invariant(g);return event}
 const over=finish(g);
 if(!over)g.turn=g.people[seat].out?next(g,seat):seat;
 invariant(g);return event;
}
function sameIds(a,b){return Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i])}
const {choose,autoSlam}=createBotPolicy({options,assert,withBotTarget,finalDuelActive,random,stage,topRun,slamOptions,move});
const snapshot=createSnapshotCodec({invariant,VERSION,EXPERIMENTAL_VERSION});
const api={VERSION,EXPERIMENTAL_VERSION,DECK_SIZE,ACTIONS,deck,effectiveDeck,create,start,swap,autoSetup,stage,count,invariant,
 options,slamOptions,followUpOptions,finalHandBridge,topRun,isLegal,finalDuelActive,move,resolveDump,dumpTargets,botDumpTarget,choose,autoSlam,next,createEngine,...snapshot};
return api;
}
module.exports=createEngine;
