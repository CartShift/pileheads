'use strict';
// Quick Play table rules, without a database: seats, clocks, AI timing, privacy
// and the line between human and AI results. Time is simulated.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const E=require('../packages/game-engine'),S=require('../scripts/smart-table.cjs'),AI=require('../scripts/ai-opponents.cjs');
const Progression=require('../scripts/player-progression.cjs'),History=require('../scripts/private-history.cjs');
const hash=()=>crypto.randomBytes(32).toString('hex'),fail=(status,code)=>{throw Object.assign(Error(code),{status,code})};
// The same card actions as the API, reduced to engine moves for this test.
const turn=(g,seat,b)=>{if(b.action==='move'){E.move(g,seat,b.move);return true}if(b.action==='dump-target'){E.resolveDump(g,seat,b.target);return true}return false};
let now=1e12;
const act=(g,seat,b)=>S.act(structuredClone(g),seat,b,{turn,fail,now})??g;
const check=g=>{E.invariant(g);assert.equal(g.botSeats.length+g.humanCount,S.SEATS);assert.equal(g.setupReady.length,S.SEATS);JSON.stringify(g);return g};
const actor=g=>g.pendingDump?.seat??g.pendingCounter?.seat??g.turn;
function human(g,seat){
 const o=AI.observe(g,seat),m=AI.decide(o,'chef',Math.random);
 return act(g,seat,m.type==='dump-target'?{action:'dump-target',target:m.target}:{action:'move',move:AI.toMove(g,seat,m)});
}
const waits=[];
/** Let the table run: AI acts when due, `awake` people act a moment after their turn comes. */
function step(g,awake){
 const p=S.plan(g),seat=actor(g);
 if(p){
  assert.equal(S.tick(structuredClone(g),p.at-S.CLOCK.turn),null,'nothing happens early');
  waits.push(p.at-g.smart.at);
  const last=g.events.at(-1);
  if(p.turn&&last?.reason==='number'&&last.drawnCount&&S.isHuman(g,last.seat)&&!g.smart.seats[last.seat].auto&&!g.people[last.seat].out)assert.ok(p.at-g.smart.at>=2100,'a person can always SNAP first');
  if(!awake.includes(seat)||S.driven(g,seat)||p.at<now+900){now=Math.max(now,p.at);return S.tick(g,now)}
 }
 now+=900;
 return awake.includes(seat)&&!S.driven(g,seat)?human(g,seat):g;
}
function round(g,awake){let n=0;while(g.phase==='play'){assert.ok(n++<1500);const next=step(g,awake);if(next===g)now+=5000;const late=S.expire(structuredClone(next),now);g=check(late||next)}return g}

// 1. One person, a whole match, a rematch: no clocks, no waiting, nothing counted as human play.
{
 const me=hash();let {g,seat}=S.open({hash:me,name:'Lucky Otter',now});check(g);
 assert.ok(S.holds(g,seat,me)&&!S.holds(g,seat,hash()));assert.equal(S.openCount(g),2);assert.ok(g.smart.say.line.endsWith('.hello'));
 for(let r=1;r<=S.ROUNDS;r++){
  assert.equal(g.round,r);assert.equal(g.phase,'setup');assert.equal(g.smart.clock,undefined);assert.equal(S.plan(g),null);
  g=check(act(g,seat,{action:'ready',ready:true}));assert.equal(g.phase,'play','alone with AI, ready means go');
  const before=g;g=round(g,[seat]);assert.equal(g.smart.clock,undefined);assert.equal(g.assistedRound,true);
  assert.deepEqual(S.metrics(before,g,'move').sort(),['rounds_solo','seat_rounds_ai','seat_rounds_ai','seat_rounds_human',...(r===3?['matches_finished']:[])].sort());
  if(r<S.ROUNDS)g=act(g,seat,{action:'rematch-ready',ready:true});
 }
 assert.equal(S.openCount(g),0,'nobody is seated at a finished match');
 const room=g.roomInstanceId,crew=g.smart.seats.map(s=>s.ai),done=g;
 g=check(act(g,seat,{action:'rematch'}));assert.equal(g.round,1);assert.notEqual(g.roomInstanceId,room);assert.deepEqual(g.smart.seats.map(s=>s.ai),crew);
 assert.equal(g.roomStandings.completedRounds,0);assert.deepEqual(S.metrics(done,g,'rematch'),['rematches']);
 g=act(g,seat,{action:'leave'});assert.equal(S.openCount(g),null);assert.equal(g.smart.closed,true);
}
// 2. People replace AI until the table is all human; only then does a round count as human.
const on={PILEHEAD_PRIVATE_HISTORY_SCHEMA_READY:'1',PILEHEAD_HISTORY_SHARED_DATABASE_READY:'1',PILEHEAD_ROUND_HISTORY_SCHEMA_READY:'1',PILEHEAD_ACCOUNT_SCHEMA_READY:'1',PILEHEAD_PLAYER_SCHEMA_READY:'1',PILEHEAD_PLAYER_DATABASE_URL:'x',PILEHEAD_PLAYER_ORIGIN:'x',PILEHEAD_ROUND_HISTORY_ENABLED:'1',PILEHEAD_PRIVATE_HISTORY_ENABLED:'1',PILEHEAD_ACCOUNT_ENABLED:'1',PILEHEAD_PROGRESSION_SCHEMA_READY:'1',PILEHEAD_PROGRESSION_ENABLED:'1'};
function full(){const hs=[hash(),hash(),hash()];let {g,seat}=S.open({hash:hs[0],now});const seats=[seat];for(const h of hs.slice(1)){const j=S.join(g,{hash:h,now});g=check(j.g);seats.push(j.seat)}return {g,seats,hs}}
{
 let {g,seats}=full();assert.equal(new Set(seats).size,3);assert.equal(new Set(g.smart.seats.map(s=>s.name)).size,3);
 assert.equal(S.join(g,{hash:hash(),now}),null);assert.equal(S.openCount(g),0);
 assert.equal(g.assistedRound,false);assert.ok(Progression.eligible(g,on));
 assert.equal(g.smart.clock.kind,'setup','people waiting for people have a clock');
 for(const s of seats)g=act(g,s,{action:'ready',ready:true});assert.equal(g.phase,'play');
 const before=g;g=round(g,seats);assert.equal(g.assistedRound,false);assert.ok(History.available(g,on));
 assert.deepEqual(S.metrics(before,g,'move'),['rounds_human','seat_rounds_human','seat_rounds_human','seat_rounds_human']);
 // The moment anyone leaves, the round stops counting, even in setup.
 for(const s of seats)g=act(g,s,{action:'rematch-ready',ready:true});assert.equal(g.round,2);assert.ok(Progression.eligible(g,on));
 g=check(act(g,seats[1],{action:'leave'}));assert.equal(g.assistedRound,true);assert.equal(S.openCount(g),1);
 const back=S.join(g,{hash:hash(),now});g=check(back.g);assert.equal(back.seat,seats[1]);assert.equal(g.humanCount,3);
 assert.equal(Progression.eligible(g,on),false,'a seat that changed hands never earns history or XP');
}
// 3. Going quiet: AI covers, the match goes on, and the player can come back at any time.
{
 let {g,seats}=full();for(const s of seats)g=act(g,s,{action:'ready',ready:true});
 const away=actor(g);assert.equal(g.smart.clock.seat,away);assert.equal(S.expire(structuredClone(g),now),null);
 now=g.smart.clock.expiresAt;const before=g;g=check(S.expire(structuredClone(g),now));
 assert.equal(g.smart.seats[away].auto,true);assert.equal(g.assistedRound,true);assert.deepEqual(S.metrics(before,g,'expire'),['covers']);assert.equal(g.moves,before.moves);
 const p=S.plan(g);assert.equal(p.seat,away);now=p.at;g=check(S.tick(g,now));assert.ok(g.moves>before.moves);
 assert.equal(S.openSeats(g).includes(away),false,'a covered seat still belongs to its player');
 const covered=g;g=check(act(g,away,{action:'resume'}));assert.equal(g.smart.seats[away].auto,undefined);assert.deepEqual(S.metrics(covered,g,'resume'),['returns']);
 // Everyone but one goes away for good: no more clock, and the round still finishes.
 const stay=seats.find(s=>s!==away);g=round(g,[stay]);assert.equal(S.present(g).length,1);assert.equal(g.phase,'over');
 g.smart.gone=[away];g=check(act(g,stay,{action:'rematch-ready',ready:true}));
 assert.ok(g.smart.seats[away].ai,'an empty chair goes back to the crew');assert.equal(g.smart.gone,undefined);
 assert.equal(g.smart.seats.filter(s=>s.auto).length,1);
}
// 4. The view hides the seed, the plan and every card a player may not see.
{
 const {g,seat}=S.open({hash:hash(),now}),x=S.project(g,seat,now),text=JSON.stringify(x);
 assert.ok(!text.includes(g.smart.seed)&&!text.includes(g.smart.seats[seat].t));assert.equal(x.botSlamReady,false);assert.equal(x.botFollowupReady,false);
 assert.deepEqual(Object.keys(x.smart).sort(),['match','rounds','say','seats','tickInMs']);
}
// 5. Everything at once: people arrive, leave, sleep and return in any phase.
let joins=0,phases=new Set();
for(let table=0;table<25;table++){
 const h0=hash();let {g,seat}=S.open({hash:h0,now}),who=new Map([[seat,true]]);
 for(let i=0;i<450&&!g.smart.closed;i++){
  const r=Math.random();
  if(r<.03){const at=g.phase,j=S.join(g,{hash:hash(),now});if(j){g=j.g;who.set(j.seat,true);joins++;phases.add(at)}}
  else if(r<.036&&who.size>1){const s=[...who.keys()][0];who.delete(s);g=act(g,s,{action:'leave'})}
  else if(r<.05){const s=[...who.keys()].at(-1);who.set(s,!who.get(s));if(who.get(s))g=act(g,s,{action:'resume'})}
  else if(g.phase==='play')g=step(g,[...who].filter(([,a])=>a).map(([s])=>s));
  else{const s=S.present(g).find(s=>who.get(s));if(s!==undefined)g=act(g,s,g.phase==='setup'?{action:'ready',ready:true}:{action:'rematch'});else now+=20000}
  g=S.expire(structuredClone(g),now)||g;check(g);
  for(const s of who.keys())assert.ok(S.isHuman(g,s));
  if(g.humanCount<3||g.smart.seats.some(s=>s.auto))assert.equal(g.assistedRound,true);
 }
}
assert.ok(joins>60&&phases.size===3,'people joined in setup, in play and between rounds');
waits.sort((a,b)=>a-b);
assert.ok(waits[0]>=250&&waits.at(-1)<=4200,'AI thinking time '+waits[0]+'-'+waits.at(-1)+' ms');
console.log('PASS Quick Play table rules: solo, mixed and all-human matches, joins in every phase, cover and return, separation, privacy; AI median '+waits[waits.length>>1]+' ms');
