'use strict';
// Quick Play tables. A table is always playable: every seat holds a person or a
// clearly labelled AI, people take AI seats as they arrive, and AI covers a
// person who goes quiet. Pure state transitions only; api/pilehead.js owns I/O.
const crypto=require('node:crypto'),E=require('../packages/game-engine');
const {freshGame}=require('./online-game.cjs'),Standings=require('./room-standings.cjs'),AI=require('./ai-opponents.cjs');
const {tableName}=require('../packages/game-protocol/table-names.cjs');
// One format for everyone, so a small community is never split.
const SEATS=3,ROUNDS=3;
const CLOCK=Object.freeze({setup:45000,turn:30000,dump:20000,counter:20000,over:25000});
const COVER='zen',RELEASE_AFTER=60000,EARLY=60;

const is=g=>g?.smart?.v===1;
const seatsOf=g=>g.smart.seats;
const isAi=(g,seat)=>Boolean(seatsOf(g)[seat]?.ai);
const isHuman=(g,seat)=>Boolean(seatsOf(g)[seat])&&!isAi(g,seat);
const present=g=>seatsOf(g).flatMap((s,i)=>!s.ai&&!s.auto?[i]:[]);
const driven=(g,seat)=>isAi(g,seat)||seatsOf(g)[seat].auto===true;
const actorOf=g=>g.pendingDump?.seat??g.pendingCounter?.seat??g.turn;
const complete=g=>g.phase==='over'&&g.round>=ROUNDS;
const tag=hash=>hash.slice(0,16);
/** The room row stays the authority on who owns a seat, even after a seat changes hands. */
const holds=(g,seat,hash)=>isHuman(g,seat)&&seatsOf(g)[seat].t===tag(hash);

// Reproducible per table and moment, unknowable to players: the seed never leaves the server.
function dice(g,label){
 let block=crypto.createHmac('sha256',g.smart.seed).update(label).digest(),at=0;
 return()=>{if(at>28){block=crypto.createHash('sha256').update(block).digest();at=0}const n=block.readUInt32BE(at);at+=4;return n/4294967296};
}
const moment=g=>[g.smart.match,g.round,g.phase,g.moves,actorOf(g),g.pendingDump?'d':g.pendingCounter?'c':''].join(':');

/** AI seats a person may take right now, best seat first. */
function openSeats(g){
 if(complete(g))return [];
 const free=seatsOf(g).flatMap((s,i)=>s.ai?[i]:[]);
 const points=i=>g.roomStandings?.seats[i]?.points??0;
 if(g.phase!=='play')return free.sort((a,b)=>points(b)-points(a)||a-b);
 // The last round must still have a draw pile, so nobody arrives for a farewell.
 if(g.round>=ROUNDS&&!g.stock.length)return [];
 return free.filter(i=>!g.people[i].out&&g.pendingDump?.seat!==i&&g.pendingCounter?.seat!==i)
  .sort((a,b)=>(a===g.turn)-(b===g.turn)||points(b)-points(a)||a-b);
}
/** Column value: how many AI seats are free, 0 when full, null when the table is closed. */
const openCount=g=>g.smart.closed?null:openSeats(g).length;

function sync(g){
 g.botSeats=seatsOf(g).flatMap((s,i)=>s.ai?[i]:[]);
 g.humanCount=SEATS-g.botSeats.length;
 // Only a round played start to finish by the same people counts as human play.
 g.assistedRound=g.smart.touched===true||g.botSeats.length>0;
 return g;
}
function arrange(g,seat){if(g.phase==='setup'&&!g.setupReady[seat]){E.autoSetup(g,seat);g.setupReady[seat]=true}}
function say(g,seat,what){if(isAi(g,seat))g.smart.say={n:(g.smart.say?.n??0)+1,seat,line:seatsOf(g)[seat].ai+'.'+what,move:g.moves}}

function deal(smart,{round,starterSeat=null,standings=null,roomInstanceId}){
 const g=freshGame({players:SEATS,humans:SEATS,bots:0,round,starterSeat,roundLimit:ROUNDS});
 if(standings)g.roomStandings=standings;
 g.publicMatch=true;g.roomInstanceId=roomInstanceId;
 g.smart={...smart,touched:false};
 for(let seat=0;seat<SEATS;seat++)if(driven(g,seat)){if(!isAi(g,seat))g.smart.touched=true;arrange(g,seat)}
 return sync(g);
}
function open({hash,name,now=Date.now(),random=()=>crypto.randomInt(2**32)/2**32}){
 const crew=AI.lineup(SEATS-1,random),mine=crypto.randomInt(SEATS);
 const seats=Array.from({length:SEATS},(_,i)=>i===mine?{name:name||tableName(random),t:tag(hash)}:{ai:crew.shift()});
 const g=deal({v:1,seed:crypto.randomBytes(24).toString('base64url'),match:1,joins:0,at:now,seats},{round:1,roomInstanceId:crypto.randomUUID()});
 greet(g);
 return {g:clock(null,g,now),seat:mine};
}
function greet(g){const ai=g.botSeats;if(ai.length)say(g,ai[Math.floor(dice(g,'hello:'+g.smart.match)()*ai.length)],'hello')}
function join(g,{hash,name,now=Date.now(),random}){
 const seat=openSeats(g)[0];
 if(seat===undefined)return null;
 const before=structuredClone(g),taken=seatsOf(g).map(s=>s.name);
 let alias=name||tableName(random);
 for(let i=0;taken.includes(alias)&&i<20;i++)alias=tableName(random);
 seatsOf(g)[seat]={name:alias,t:tag(hash),from:{round:g.round,phase:g.phase}};
 g.smart.joins++;
 if(g.phase==='setup')g.setupReady[seat]=false;
 else if(g.phase==='play')g.smart.touched=true;
 else g.rematchReady[seat]=true; // nothing on the last result is theirs to read
 if(g.smart.say?.seat===seat)delete g.smart.say;
 sync(g);
 return {g:clock(before,g,now),seat};
}

/** The AI's next action and the moment it is due, or null when no AI should act. */
function plan(g){
 if(g.phase!=='play'||!present(g).length)return null;
 const key=moment(g),actor=actorOf(g),last=g.events.at(-1),found=[];
 const quick=present(g).every(i=>g.people[i].out)?.35:1;
 for(let seat=0;seat<SEATS;seat++){
  if(!driven(g,seat))continue;
  const id=seatsOf(g)[seat].ai||COVER,p=AI.POLICY[id],r=dice(g,'notice:'+key+':'+seat);
  const snap=E.followUpOptions(g,seat)[0],slam=E.slamOptions(g,seat)[0];
  const sees=r(),lag=r();
  if(snap&&sees<p.snap)found.push({seat,move:snap,wait:(750+lag*850)*p.pace});
  if(slam&&sees<p.slam)found.push({seat,move:slam,wait:(950+lag*1250)*p.pace});
  if(seat===actor){
   const o=AI.observe(g,seat);
   let wait=(900+r()*1000+Math.min(o.options.length,6)*70)*p.pace;
   if(last?.burned||last?.action==='dump'||last?.type==='blind-fail'||last?.type==='counter-dump')wait+=600;
   if(o.stage==='down')wait+=350;
   // A person who just drew cards always gets a fair chance to SNAP.
   if(last&&last.seat!==seat&&!driven(g,last.seat)&&last.reason==='number'&&last.drawnCount)wait=Math.max(wait,2100);
   found.push({seat,turn:true,wait});
  }
 }
 if(!found.length)return null;
 const next=found.sort((a,b)=>a.wait-b.wait||a.seat-b.seat)[0];
 return {...next,at:g.smart.at+Math.round(next.wait*quick)};
}
function react(g,event){
 if(!event)return;
 const r=dice(g,'say:'+g.smart.match+':'+g.round+':'+g.moves)(),quiet=g.moves-(g.smart.say?.move??-9)<3,ai=seat=>Number.isInteger(seat)&&isAi(g,seat);
 if(g.phase==='over'){if(ai(g.loser))say(g,g.loser,'last');return}
 if(g.finishedOrder.length===1&&g.finishedOrder[0]===event.seat&&g.people[event.seat].out&&ai(event.seat))return say(g,event.seat,'out');
 if(event.type==='slam')return ai(event.seat)&&say(g,event.seat,'slam');
 if(quiet)return;
 const target=event.target;
 if((event.action==='dump'||event.type==='counter-dump')&&event.takenCount){
  if(ai(target)&&event.takenCount>=3&&r<.55)return say(g,target,'dumped');
  return ai(event.seat)&&r<.8?say(g,event.seat,'dump'):undefined;
 }
 if(!ai(event.seat))return;
 if(event.reason==='snap'&&r<.6)say(g,event.seat,'snap');
 else if(event.burned&&event.burnedCount>=3&&r<.55)say(g,event.seat,'burn');
 else if((event.type==='take'||event.type==='blind-fail')&&event.takenCount>=5&&r<.4)say(g,event.seat,'pickup');
}
/** Apply one due AI action. Returns the new state or null when nothing is due. */
function tick(g,now=Date.now()){
 const p=plan(g);
 if(!p||now<p.at-EARLY)return null;
 const before=structuredClone(g);
 if(p.move)E.move(g,p.seat,p.move);
 else{
  const id=seatsOf(g)[p.seat].ai||COVER,m=AI.decide(AI.observe(g,p.seat),id,dice(g,'decide:'+moment(g)));
  if(m.type==='dump-target')E.resolveDump(g,p.seat,m.target);else E.move(g,p.seat,AI.toMove(g,p.seat,m));
 }
 return after(before,g,now);
}
function after(before,g,now){
 if(g.moves!==before.moves)react(g,g.events.at(-1));
 if(g.phase==='over'&&before.phase==='play')Standings.record(g);
 return clock(before,sync(g),now);
}

function advanceIfReady(g){
 const here=present(g);
 if(!here.length)return g;
 if(g.phase==='setup'){
  if(here.every(i=>g.setupReady[i])){for(let i=0;i<SEATS;i++)arrange(g,i);sync(g);E.start(g)}
  return g;
 }
 return g.phase==='over'&&here.every(i=>g.rematchReady[i])?nextDeal(g):g;
}
/** `gone`: covered seats whose player has not been seen for a while; they go back to the crew. */
function nextDeal(g){
 for(const seat of g.smart.gone||[])if(isHuman(g,seat)&&seatsOf(g)[seat].auto)recast(g,seat);
 delete g.smart.gone;
 if(complete(g)){
  const next=deal({...g.smart,match:g.smart.match+1},{round:1,roomInstanceId:crypto.randomUUID()});
  greet(next);return next;
 }
 const winner=g.finishedOrder[0];
 return deal(g.smart,{round:g.round+1,starterSeat:Number.isInteger(winner)?winner:null,standings:Standings.record(g),roomInstanceId:g.roomInstanceId});
}
function recast(g,seat){
 seatsOf(g)[seat]={ai:AI.lineup(1,dice(g,'recast:'+moment(g)+':'+seat),seatsOf(g).map(s=>s.ai).filter(Boolean))[0]};
}
function cover(g,seat){if(isHuman(g,seat)){seatsOf(g)[seat].auto=true;g.smart.touched=true;arrange(g,seat)}}
function uncover(g,seat){
 if(!seatsOf(g)[seat].auto)return false;
 delete seatsOf(g)[seat].auto;
 if(g.phase==='setup')g.setupReady[seat]=false; // their cards, their choice again
 return true;
}

// Clocks run only when people wait for each other. Alone with the crew, take all day.
function clockFor(g){
 if(present(g).length<2)return null;
 if(g.phase==='setup')return {kind:'setup',seat:null,key:moment(g)+':'+g.smart.joins};
 if(g.phase==='over')return complete(g)&&!g.rematchReady.some((r,i)=>r&&isHuman(g,i))?null:{kind:'over',seat:null,key:moment(g)};
 const seat=actorOf(g);
 return driven(g,seat)?null:{kind:g.pendingDump?'dump':g.pendingCounter?'counter':'turn',seat,key:moment(g)};
}
function clock(before,g,now){
 if(!before||moment(before)!==moment(g))g.smart.at=now;
 const c=clockFor(g),old=before?.smart.clock;
 if(!c)delete g.smart.clock;
 else g.smart.clock=old?.key===c.key?old:{...c,expiresAt:now+CLOCK[c.kind]};
 return g;
}
/** Resolve an expired clock: AI covers whoever is holding up the table. */
function expire(g,now=Date.now()){
 const c=g.smart.clock;
 if(!c||now<c.expiresAt)return null;
 const before=structuredClone(g);
 if(c.kind==='setup'){for(const i of present(g))if(!g.setupReady[i])cover(g,i)}
 else if(c.kind==='over'){for(const i of present(g))if(!g.rematchReady[i])cover(g,i)}
 else cover(g,c.seat);
 return after(before,advanceIfReady(sync(g)),now);
}

/** Player commands that do not touch cards. They are safe to re-apply to newer state. */
const FREE=new Set(['ready','rematch','rematch-ready','resume','leave']);
/** `turn` applies a card action (shared with private tables). Returns null when nothing changed. */
function act(g,seat,b,{turn,fail,now=Date.now()}){
 const before=structuredClone(g);
 if(b.action==='leave'){
  recast(g,seat);g.smart.touched=true;arrange(g,seat);sync(g);
  if(!g.humanCount){g.smart.closed=true;delete g.smart.clock;return g}
  return after(before,advanceIfReady(g),now);
 }
 const back=uncover(g,seat);
 if(b.action==='resume'){if(!back)return null}
 else if(b.action==='ready'){
  if(g.phase!=='setup')fail(409,'already_started');
  if(typeof b.ready!=='boolean')fail(400,'bad_ready');
  g.setupReady[seat]=b.ready;
 }else if(b.action==='rematch'||b.action==='rematch-ready'){
  if(g.phase!=='over')fail(409,'game_not_finished');
  if(b.action==='rematch-ready'&&typeof b.ready!=='boolean')fail(400,'bad_ready');
  g.rematchReady[seat]=b.action==='rematch'||b.ready;
 }else if(!turn(g,seat,b))fail(400,'unknown_action');
 return after(before,advanceIfReady(g),now);
}

/** Aggregate names for what this transition means. No identities, no room codes. */
function metrics(before,g,action){
 const out=[],people=g=>seatsOf(g).filter(s=>!s.ai).length;
 if(before.phase==='play'&&g.phase==='over'){
  const humans=people(g);
  out.push(!g.assistedRound?'rounds_human':humans>1?'rounds_mixed':'rounds_solo');
  for(let i=0;i<SEATS;i++)out.push(driven(g,i)?'seat_rounds_ai':'seat_rounds_human');
  if(complete(g))out.push('matches_finished');
 }
 if(g.smart.match>before.smart.match)out.push('rematches');
 if(action==='leave')out.push('leaves');
 seatsOf(g).forEach((s,i)=>{const was=seatsOf(before)[i];if(s.t&&s.t===was.t){if(s.auto&&!was.auto)out.push('covers');if(!s.auto&&was.auto)out.push('returns')}});
 return out;
}

/** What one seat may see on top of the ordinary redacted view. */
function project(g,seat,now=Date.now()){
 const p=plan(g),c=g.smart.clock,here=present(g);
 // One browser drives; the others only step in if it goes quiet.
 const order=here.indexOf(seat),late=(order<0?here.length:order)*900;
 const due=[p?.at,c?.expiresAt].filter(Number.isFinite);
 return {
  smart:{seats:seatsOf(g).map(s=>s.ai?{ai:s.ai}:{name:s.name,...(s.auto?{covered:true}:{}),...(s.from?{from:s.from}:{})}),
   match:g.smart.match,rounds:ROUNDS,tickInMs:due.length?Math.max(0,Math.min(...due)-now)+late+25:null,
   say:g.smart.say?{n:g.smart.say.n,seat:g.smart.say.seat,line:g.smart.say.line}:null},
  deadline:c?{kind:c.kind==='over'?'intermission':c.kind,seat:c.seat,expiresAt:c.expiresAt,remainingMs:Math.max(0,c.expiresAt-now)}:null,
  rematchReady:g.rematchReady.map(Boolean),botFollowupReady:false,botSlamReady:false
 };
}
module.exports={SEATS,ROUNDS,CLOCK,RELEASE_AFTER,FREE,is,holds,isHuman,isAi,present,driven,openSeats,openCount,open,join,plan,tick,expire,act,metrics,project,complete,tag};
