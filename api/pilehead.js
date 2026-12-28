'use strict';
/* PILEHEAD public room API. Server is authoritative and hands are seat-private. */
const crypto=require('node:crypto'),E=require('../packages/game-engine');
const Runtime=require('../scripts/runtime-config.cjs');
const Standings=require('../scripts/room-standings.cjs');
const {freshGame}=require('../scripts/online-game.cjs');
const Deadlines=require('../scripts/public-room-deadlines.cjs');
const Lifecycle=require('../scripts/room-lifecycle.cjs');
const RoundHistory=require('../scripts/round-receipts.cjs');
const PrivateHistory=require('../scripts/private-history.cjs');
const Progression=require('../scripts/player-progression.cjs');
const Smart=require('../scripts/smart-table.cjs'),SmartStore=require('../scripts/smart-table-store.cjs');
const {isTableName}=require('../packages/game-protocol/table-names.cjs');let client;
function db(){if(!process.env.PILEHEAD_DATABASE_URL)throw error(503,'online_not_configured');return client||(client=require('@neondatabase/serverless').neon(process.env.PILEHEAD_DATABASE_URL))}
function query(s,args=[]){return db().query(s,args)}
function error(status,code){return Object.assign(Error(code),{status,code})}
function fail(status,code){throw error(status,code)}
const h=s=>crypto.createHash('sha256').update(s).digest('hex');
const REACTION_TYPES=new Set(['fire','wow','laugh','ouch','gg']);
const recentReactions=g=>(Array.isArray(g?.reactionEvents)?g.reactionEvents:[])
 .filter(x=>x&&typeof x.id==='string'&&REACTION_TYPES.has(x.kind)&&
  Number.isInteger(x.seat)&&Number.isFinite(x.at)&&Date.now()-x.at<20000);

const secret=()=>crypto.randomBytes(32).toString('base64url');
function code(x){if(typeof x!=='string'||!/^[A-HJ-NP-Z2-9]{8}$/.test(x.toUpperCase()))fail(400,'invalid_code');return x.toUpperCase()}
function makeCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from(crypto.randomBytes(8),n=>a[n%a.length]).join('')}
function name(v){const x=typeof v==='string'?v.trim().replace(/[\u0000-\u001f\u007f<>]/g,'').slice(0,24):'';if(!x)fail(400,'name_required');return x}
// Preserve active 52-card rounds from 1.2–1.5 and 54-card v1.6 rounds after v1.7.
// Validate old card identities and conservation before accepting saved room state.
function compatibleLegacy(g){
 if(!['pilehead-1.2.0','pilehead-1.3.0','pilehead-1.4.0','pilehead-1.5.0','pilehead-1.6.0','pilehead-1.7.0'].includes(g?.version))return false;
 try{
  E.invariant(g);
  if(!['setup','play','over'].includes(g.phase)||g.people.length<2||g.people.length>5)return false;
  const expected=E.deck(g.version),cards=[...g.stock,...g.pile,...g.ashes,
   ...g.people.flatMap(p=>[...p.hand,...p.up,...p.down])];
  return cards.every(c=>{const reference=expected[c.id];
   return reference&&c.kind===reference.kind&&c.rank===reference.rank&&c.action===reference.action});
 }catch{return false}
}
function validateLoaded(r){
 if(!r)fail(404,'room_not_found');
 if(new Date(r.expires_at)<=new Date())fail(410,'room_expired');
 if(r.state?.version===E.EXPERIMENTAL_VERSION){try{E.invariant(r.state)}catch{fail(409,'room_rules_changed')}}
 else if(r.state?.version!==E.VERSION&&!compatibleLegacy(r.state))fail(409,'room_rules_changed');
 return r;
}
async function load(id){
 const rows=await query('SELECT code,capacity,revision,status,state,expires_at FROM pilehead_rooms WHERE code=$1',[id]);
 return validateLoaded(rows[0]);
}
async function quota(req,action,max){const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'?').split(',')[0].slice(0,100);
 const key=h([action,Math.floor(Date.now()/3600000),ip,process.env.PILEHEAD_DATABASE_URL].join('|'));
 const rows=await query("INSERT INTO pilehead_rate_limits(bucket,hits,expires_at) VALUES ($1,1,now()+interval '2 hours') ON CONFLICT(bucket) DO UPDATE SET hits=pilehead_rate_limits.hits+1 RETURNING hits",[key]);
 if(rows[0].hits>max)fail(429,'rate_limited')}
async function seatWriteQuota(room,seat){
 const bucket=h(['seat-write',room,seat,Math.floor(Date.now()/60000)].join(':'));
 const rows=await query("INSERT INTO pilehead_rate_limits(bucket,hits,expires_at) VALUES ($1,1,now()+interval '10 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=pilehead_rate_limits.hits+1 RETURNING hits",[bucket]);
 if(Number(rows[0]?.hits)>300)fail(429,'rate_limited');
}
function humanCount(g){return Number.isInteger(g.humanCount)?g.humanCount:g.people.length}
const recoveryWait=60000;
function hostSeat(g){return Number.isInteger(g.hostSeat)?g.hostSeat:0}
function recoverable(member){return Boolean(member)&&Date.now()-new Date(member.last_seen_at).getTime()>=recoveryWait}
function botSeats(g){return Array.isArray(g.botSeats)?g.botSeats:[]}
const tournamentLimits=new Set([3,5,10]);
function tournamentLimit(g){return tournamentLimits.has(g.roundLimit)?g.roundLimit:null}
function redacted(g,seat){return{phase:g.phase,turn:g.turn,moves:g.moves,stockCount:g.stock.length,
  rulesVersion:g.version,
  ruleSet:g.ruleSet||'original',
  endgameRule:(g.version===E.VERSION||g.version===E.EXPERIMENTAL_VERSION||g.version==='pilehead-1.7.0')&&g.endgameRule==='final-duel'?'final-duel':'classic',
   omitSkip:g.omitSkip===true,
 round:g.round||1,humanCount:humanCount(g),botSeats:botSeats(g),
 standings:Standings.publicStandings(g),
 roundLimit:tournamentLimit(g),
 ...(g.assistedRound===true?{assistedRound:true}:{}),
 tournamentWithdrawal:g.tournamentWithdrawal?{seat:g.tournamentWithdrawal.seat,...(g.tournamentWithdrawal.reason==='deadline'?{reason:'deadline',deadlineKind:g.tournamentWithdrawal.deadlineKind}:{})}:null,
 ...(g.publicMatch===true?{publicMatch:true,deadline:Deadlines.projection(g)}:{}),
 rematchReady:Array.from({length:humanCount(g)},(_,i)=>g.rematchReady?.[i]===true),
 starterSeat:g.starterSeat??0,starterReason:g.starterReason||'draw',startedAt:g.startedAt||null,
 blindReveal:g.blindReveal?.expiresAt>Date.now()?g.blindReveal:null,
 botFollowupReady:botSeats(g).some(bot=>E.followUpOptions(g,bot).length>0),
  // Public boolean only, not a disclosure of bot rank or private card IDs.
  botSlamReady:botSeats(g).some(bot=>E.slamOptions(g,bot).length>0),
 pile:g.pile,ashesCount:g.ashes.length,limit:g.limit,slamOpen:g.slamOpen,pendingDump:g.pendingDump?{seat:g.pendingDump.seat}:null,pendingCounter:g.pendingCounter?{seat:g.pendingCounter.seat,attacker:g.pendingCounter.attacker,count:g.pendingCounter.ids.length}:null,setupReady:g.setupReady||g.people.map(()=>false),loser:g.loser,finishedOrder:g.finishedOrder,
 reactions:recentReactions(g),
 players:g.people.map((p,i)=>({seat:i,out:p.out,up:p.up,handCount:p.hand.length,downCount:p.down.length,pickups:p.pickups,
 ...(i===seat?{hand:p.hand,blindSlots:p.down.map((_,j)=>j)}:{})})),
 events:g.events.slice(-24).map(({type,seat,source,reason,count,burned,burnedCount,rank,action,target,takenCount,erodedCount,drawnCount,bridgeCount,move,skippedSeats})=>({type,seat,source,reason,count,burned,burnedCount,rank,action,target,takenCount,erodedCount,drawnCount,bridgeCount,move,...(Array.isArray(skippedSeats)?{skippedSeats}:{})})),
 legal:!g.tournamentWithdrawal&&g.phase==='play'&&g.turn===seat?E.options(g,seat).map(m=>m.source==='down'?{type:'play',source:'down',index:g.people[seat].down.findIndex(c=>c.id===m.ids[0])}:m):[],
 slam:!g.tournamentWithdrawal&&g.phase==='play'?E.slamOptions(g,seat):[],
 followup:!g.tournamentWithdrawal&&g.phase==='play'?E.followUpOptions(g,seat):[]
}}
async function view(r,seat,env){const smart=Smart.is(r.state);
 const members=(await query('SELECT seat,display_name,last_seen_at,is_away FROM pilehead_members WHERE code=$1 ORDER BY seat',[r.code])).filter(m=>!smart||Smart.isHuman(r.state,m.seat));
 return {ok:true,code:r.code,revision:r.revision,capacity:r.capacity,
 humanCount:humanCount(r.state),botCount:botSeats(r.state).length,
 status:r.status,expiresAt:r.expires_at,me:seat,host:!smart&&seat===hostSeat(r.state),hostSeat:hostSeat(r.state),
 ...(env.PILEHEAD_RIVALRY_EXTENDED_ENABLED==='1'&&PrivateHistory.available(r.state,env)?{extendedRivalriesAvailable:true}:{}),
 ...(env.PILEHEAD_FRIENDSHIP_RIVALRIES_ENABLED==='1'&&PrivateHistory.available(r.state,env)?{friendshipRivalriesEnabled:true}:{}),
 ...(env.PILEHEAD_TABLE_FRIENDS_ENABLED==='1'&&!r.state.smart&&PrivateHistory.available(r.state,env)&&r.state.version===E.VERSION&&(!r.state.publicMatch||(env.PILEHEAD_PUBLIC_TABLE_FRIENDS_ENABLED==='1'&&r.state.phase==='over'&&r.state.round===3&&r.state.roundLimit===3))&&humanCount(r.state)===r.state.people.length?{tableFriendsAvailable:true}:{}),
 historyAvailable:PrivateHistory.available(r.state,env),progressionAvailable:Progression.eligible(r.state,env),
  roundRewardAvailable:Progression.rewardsEnabled(env)&&Progression.eligible(r.state,env)&&r.state.phase==='over',
 members:members.map(m=>({seat:m.seat,name:m.display_name,
  presence:Date.now()-new Date(m.last_seen_at).getTime()>25000?'offline':m.is_away?'away':'online',
  ...(!r.state.publicMatch&&!tournamentLimit(r.state)&&recoverable(m)?{recoverable:true}:{})})),
 game:{...redacted(r.state,seat),...(smart?Smart.project(r.state,seat):{})}}}
function requireSession(req){
 const header=req.headers.authorization;
 const match=typeof header==='string'?/^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(header):null;
 if(!match)fail(401,'session_required');
 return match;
}
// One database round trip for the authoritative room and its authenticated seat.
// Preserve existing missing/expired/incompatible room errors and seat isolation.
async function loadAuthenticated(id,req){
 const match=requireSession(req);
 const rows=await query(`SELECT r.code,r.capacity,r.revision,r.status,r.state,r.expires_at,
 (SELECT m.seat FROM pilehead_members m WHERE m.code=r.code AND m.token_hash=$2) AS authenticated_seat
 FROM pilehead_rooms r WHERE r.code=$1`,[id,h(match[1])]);
 const r=validateLoaded(rows[0]);
 if(r.authenticated_seat==null)fail(403,'not_member');
 const seat=Number(r.authenticated_seat);
 const own=Smart.is(r.state)?Smart.holds(r.state,seat,h(match[1])):seat<humanCount(r.state);
 if(!Number.isInteger(seat)||seat<0||!own)fail(403,'not_member');
 return {r,seat};
}
function rivalrySession(req,env,game){
 return env.PILEHEAD_FRIENDSHIP_RIVALRIES_ENABLED==='1'&&env.PILEHEAD_FRIENDSHIP_RIVALRIES_SCHEMA_READY==='1'&&PrivateHistory.available(game,env)&&game.publicMatch!==true&&game.version===E.VERSION&&humanCount(game)===game.people.length&&PrivateHistory.sameOrigin(req.headers,env)?PrivateHistory.accountDigest(req.headers.cookie):null;
}
async function create(req,b,env){
 await quota(req,'create',15);
 const nick=name(b.name);
 // Older clients can still send only 'capacity'.
 const humans=b.humans===undefined?Number(b.capacity):Number(b.humans);
 const bots=b.bots===undefined?0:Number(b.bots);
 const cap=humans+bots;
 if(!Number.isInteger(humans)||!Number.isInteger(bots)||humans<1||bots<0||cap<2||cap>5)fail(400,'invalid_capacity');
 const endgameRule=b.endgameRule===undefined?'classic':b.endgameRule;
 if(endgameRule!=='classic'&&endgameRule!=='final-duel')fail(400,'invalid_endgame_rule');
 const ruleSet='under-five';
 // Older cached clients may still send original; every new room uses 5 DOWN.
 if(b.ruleSet!==undefined&&!['original','under-five'].includes(b.ruleSet))fail(400,'invalid_rule_set');
 const roundLimit=b.roundLimit===undefined?null:b.roundLimit;
 if(roundLimit!==null&&!tournamentLimits.has(roundLimit))fail(400,'invalid_round_limit');
 const t=secret();
 for(let tries=0;tries<4;tries++){const id=makeCode(),game=freshGame({players:cap,humans,bots,endgameRule,roundLimit,ruleSet});
  game.roomInstanceId=crypto.randomUUID();
  let created;
  try{const account=rivalrySession(req,env,game);created=await query(account?Lifecycle.CREATE_RIVALRY_ROOM_SQL:Lifecycle.CREATE_ROOM_SQL,[id,cap,JSON.stringify(game),nick,h(t),...(account?[account]:[])])}
  catch(e){if(e.code==='23505')continue;throw e}
  if(created.length!==1)fail(503,'room_create_failed');
  return {...await view(validateLoaded(created[0]),0,env),session:t};}
 fail(503,'room_create_failed')}
async function join(req,b,env){await quota(req,'join',60);const id=code(b.code),nick=name(b.name),t=secret(),r=await load(id);
 if(Smart.is(r.state))fail(403,'quick_table'); // strangers' tables have no invitations
 if(r.state.tournamentWithdrawal)fail(409,'tournament_withdrawn');
 if(r.status!=='lobby')fail(409,'already_started');
 // Contended ON CONFLICT DO NOTHING can miss a different free seat; retry.
 for(let attempt=0;attempt<4;attempt++){
  const account=rivalrySession(req,env,r.state);
  const rows=await query(account?Lifecycle.JOIN_RIVALRY_ROOM_SQL:Lifecycle.JOIN_ROOM_SQL,[id,nick,h(t),humanCount(r.state),...(account?[account]:[])]);
  if(rows.length)return {...await view(validateLoaded(rows[0]),Number(rows[0].joined_seat),env),session:t};
  // A state change (including withdrawal/expiry) is not a full room.
  const current=await load(id);
  if(current.state.tournamentWithdrawal)fail(409,'tournament_withdrawn');
  if(current.status!=='lobby')fail(409,'already_started');
 }
 fail(409,'full')}
// Card actions shared by private tables and Quick Play tables.
function cardAction(g,seat,b){
 if(b.action==='swap'){if(g.phase!=='setup')fail(409,'already_started');if(g.setupReady[seat])fail(409,'unready_to_swap');
  if(!Number.isInteger(b.handId)||!Number.isInteger(b.upId))fail(400,'bad_swap');try{E.swap(g,seat,b.handId,b.upId)}catch{fail(400,'illegal_swap')}}
 else if(b.action==='decline'){
  if(g.phase!=='play'||g.followUp?.seat!==seat)fail(409,'no_snap_available');
  g.followUp=null;
 }
 else if(b.action==='dump-target'){
  if(g.phase!=='play'||g.pendingDump?.seat!==seat)fail(409,'dump_target_not_pending');
  try{E.resolveDump(g,seat,b.target)}catch{fail(400,'invalid_dump_target')}
 }
 else if(b.action==='move'){if(g.phase!=='play')fail(409,'not_started');const m=b.move;
  if(!m||typeof m!=='object'||Array.isArray(m))fail(400,'bad_move');
  if(m.type==='counter-dump'||m.type==='counter-pass'){try{E.move(g,seat,{type:m.type,source:m.source,ids:m.ids})}catch{fail(400,'illegal_counter')}}
   else if(m.type==='take'){try{E.move(g,seat,{type:'take'})}catch{fail(400,'illegal_move')}}
  else if(m.type==='slam'||m.type==='play'||m.type==='followup'){const source=E.stage(g,seat);if(m.source!==source)fail(400,'wrong_layer');let ids;
   if(source==='down'){if(m.type==='slam'||m.type==='followup'||!Number.isInteger(m.index)||m.index<0||m.index>=g.people[seat].down.length)fail(400,'bad_blind_slot');ids=[g.people[seat].down[m.index].id]}
   else{if(!Array.isArray(m.ids)||m.ids.length<1||m.ids.length>4||!m.ids.every(Number.isInteger))fail(400,'bad_cards');ids=m.ids}
   try{E.move(g,seat,{type:m.type,source,ids,target:m.target})}catch{fail(400,'illegal_move')}}else fail(400,'bad_move');
 }
 else return false;
 return true;
}
// ---- Quick Play tables (docs/SMART-TABLES.md) -------------------------------
const smartEnabled=env=>env.PILEHEAD_SMART_TABLES_SCHEMA_READY==='1'&&env.PILEHEAD_SMART_TABLES_ENABLED==='1';
const smartStatus=g=>g.phase==='over'||g.smart.closed?'finished':g.phase==='play'?'playing':'lobby';
const smartArgs=(r,g,metrics)=>[JSON.stringify(g),smartStatus(g),r.code,r.revision,Smart.openCount(g),SmartStore.list(metrics)];
/** Commit a transition with its daily totals. Returns the new row, or null when someone else moved first. */
async function smartCommit(r,g,action,env){
 E.invariant(g);
 if(g.events.length>96)g.events.splice(0,g.events.length-96);
 const metrics=Smart.metrics(r.state,g,action);
 // An all-human round keeps the same receipt, history and progression path as before.
 const receipt=!g.assistedRound&&RoundHistory.enabled(env)?RoundHistory.receipt(r.state,g):null;
 if(!receipt)return (await query(SmartStore.SQL.save,smartArgs(r,g,metrics)))[0]||null;
 const [row]=await query(Progression.eligible(g,env)?(Progression.rewardsEnabled(env)?Progression.SQL.archiveWithRewards:Progression.SQL.archive):PrivateHistory.available(g,env)?PrivateHistory.SQL.archive:RoundHistory.ARCHIVE_ROUND_SQL,
  [JSON.stringify(g),smartStatus(g),r.code,r.revision,...RoundHistory.params(receipt)]);
 if(row)await query(SmartStore.SQL.count,[SmartStore.list(metrics)]);
 return row||null;
}
/** Before a new deal, seats whose player vanished go back to the AI crew. */
async function smartGone(r,g){
 if(g.phase!=='over'||!g.smart.seats.some(s=>s.auto))return;
 const members=await query('SELECT seat,display_name,last_seen_at,is_away FROM pilehead_members WHERE code=$1 ORDER BY seat',[r.code]);
 g.smart.gone=members.filter(m=>Date.now()-new Date(m.last_seen_at).getTime()>=Smart.RELEASE_AFTER).map(m=>m.seat);
}
/** Settle an expired clock from any request. Concurrent winners are simply re-read. */
async function smartSettle(r,req,env){
 if(!r.state.smart.clock||Date.now()<r.state.smart.clock.expiresAt)return {r};
 const g=structuredClone(r.state);await smartGone(r,g);
 const next=Smart.expire(g);
 if(!next)return {r};
 return {r:await smartCommit(r,next,'expire',env)||(await loadAuthenticated(r.code,req)).r};
}
async function smartMutation(r,seat,b,env,req){
 if(b.action==='advance'){
  // Clients only say "look now". The server alone decides who acts, what and when.
  const next=Smart.tick(structuredClone(r.state));
  const row=next?await smartCommit(r,next,'advance',env):null;
  return view(row||(next?(await loadAuthenticated(r.code,req)).r:r),seat,env);
 }
 await seatWriteQuota(r.code,seat);
 for(let attempt=0;attempt<6;attempt++){
  if(!Smart.FREE.has(b.action)&&(!Number.isInteger(b.revision)||b.revision!==r.revision))fail(409,'stale_revision');
  const g=structuredClone(r.state);await smartGone(r,g);
  const next=Smart.act(g,seat,b,{turn:cardAction,fail});
  if(!next)return view(r,seat,env);
  delete next.smart.gone;
  const row=await smartCommit(r,next,b.action,env);
  if(row)return b.action==='leave'?{ok:true,code:r.code,left:true}:view(row,seat,env);
  const current=await loadAuthenticated(r.code,req);r=current.r;
  if(current.seat!==seat)fail(403,'not_member');
 }
 fail(409,'stale_revision');
}
/** Take an AI seat at a live table, or open one. The caller's token makes this repeatable. */
async function quickJoin(req,b,env){
 const token=requireSession(req)[1],hash=h(token),name=isTableName(b.name)?b.name:null;
 if(token.length!==43)fail(401,'session_required');
 const avoid=b.avoid===undefined?null:code(b.avoid);
 const mine=async()=>{
  const [row]=await query(SmartStore.SQL.mine,[hash]);
  if(!row)return null;
  const seat=Number(row.smart_seat);
  if(!Smart.is(row.state)||new Date(row.expires_at)<=new Date()||!Smart.holds(row.state,seat,hash))fail(409,'seat_closed');
  return view(validateLoaded(row),seat,env);
 };
 const again=await mine();if(again)return again;
 if(!smartEnabled(env))fail(403,'quick_closed');
 await quota(req,'quick',120);
 const session=PrivateHistory.sameOrigin(req.headers,env)?PrivateHistory.accountDigest(req.headers.cookie):null;
 const account=session?(await query(SmartStore.SQL.account,[session]))[0]?.account_id??null:null;
 try{
  for(let attempt=0;attempt<9;attempt++){
   // In a crowd others can win every race for the shared seats. The last tries
   // open a table outright, so nobody is ever turned away.
   const force=attempt>6,[r]=force?[]:await query(SmartStore.SQL.candidate,[account,avoid]);
   if(r){
    const joined=Smart.is(r.state)&&Smart.join(structuredClone(r.state),{hash,name,random:()=>crypto.randomInt(2**32)/2**32});
    if(!joined)continue;
    const {g,seat}=joined;E.invariant(g);
    const [row]=await query(SmartStore.SQL.claim,[...smartArgs(r,g,['seats_joined']),seat,g.smart.seats[seat].name,hash,account]);
    if(row)return await view(row,seat,env);
    await new Promise(done=>setTimeout(done,crypto.randomInt(20,90)*(attempt+1)));
    continue;
   }
   const {g,seat}=Smart.open({hash,name});E.invariant(g);
   const [row]=await query(SmartStore.SQL.open,[makeCode(),Smart.SEATS,JSON.stringify(g),seat,g.smart.seats[seat].name,hash,account,avoid,Smart.openCount(g),force]);
   if(row)return await view(row,seat,env);
  }
 }catch(e){
  // The same token arrived twice at once: both requests end in the one seat.
  if(e.code==='23505'){const seated=await mine();if(seated)return seated}
  throw e;
 }
 fail(503,'service_unavailable');
}
async function mutation(r,seat,b,env){if(!Number.isInteger(b.revision)||b.revision!==r.revision)fail(409,'stale_revision');
 const g=structuredClone(r.state);
 g.setupReady??=g.people.map(()=>false);
 if(g.tournamentWithdrawal)fail(409,'tournament_withdrawn');
 if(b.action==='withdraw-tournament'){
  if(!tournamentLimit(g))fail(400,'not_tournament');
  if(g.phase==='over'&&(g.round||1)>=tournamentLimit(g))fail(409,'tournament_complete');
  if(b.confirm!==true)fail(400,'withdraw_confirmation_required');
  g.tournamentWithdrawal={seat};
  g.rematchReady=Array.from({length:humanCount(g)},()=>false);
  // Freeze the unfinished engine state; never synthesize placements or points.
 }
 else if(b.action==='recover-seat'){
  // Private endless tables only. A present player can help a disconnected
  // seat after one minute; no takeover of public or tournament matches.
  if(g.publicMatch||tournamentLimit(g)||!['setup','play','over'].includes(g.phase))fail(409,'recovery_unavailable');
  const target=b.seat;
  if(!Number.isInteger(target)||target===seat||target<0||target>=humanCount(g))fail(400,'invalid_recovery_seat');
  const members=await query('SELECT seat,display_name,last_seen_at,is_away FROM pilehead_members WHERE code=$1 ORDER BY seat',[r.code]);
  if(!recoverable(members.find(m=>m.seat===target)))fail(409,'player_not_disconnected');
  if(seat!==hostSeat(g)&&!recoverable(members.find(m=>m.seat===hostSeat(g))))fail(403,'host_only');
  if(seat!==hostSeat(g))g.hostSeat=seat;
  if(g.phase==='setup'){
    if(g.setupReady[target])fail(409,'already_ready');
    E.autoSetup(g,target);g.setupReady[target]=true;
  }else if(g.phase==='play'){
    const actor=g.pendingDump?.seat??g.pendingCounter?.seat??g.turn;
    if(actor!==target)fail(409,'not_player_turn');
    if(g.pendingDump)E.resolveDump(g,target,E.botDumpTarget(g,target));
    else E.move(g,target,E.choose(g,target,'greedy'));
  }else fail(409,'recovery_unavailable');
  // A bot-assisted round must not award account history, rivalry or XP.
  g.assistedRound=true;
 }
 else if(b.action==='settings'){
  if(seat!==hostSeat(g))fail(403,'host_only');
  if(g.phase!=='setup')fail(409,'already_started');
  if(tournamentLimit(g)!==null)fail(409,'tournament_rules_locked');
  if(b.endgameRule!=='classic'&&b.endgameRule!=='final-duel')fail(400,'invalid_endgame_rule');
  g.endgameRule=b.endgameRule;
 }
 else if(b.action==='ready'){if(g.phase!=='setup')fail(409,'already_started');
  if(typeof b.ready!=='boolean')fail(400,'bad_ready');g.setupReady[seat]=b.ready}
 else if(b.action==='start'){
  if(seat!==hostSeat(g)){
   if(g.publicMatch||tournamentLimit(g))fail(403,'host_only');
   const members=await query('SELECT seat,display_name,last_seen_at,is_away FROM pilehead_members WHERE code=$1 ORDER BY seat',[r.code]);
   if(!recoverable(members.find(m=>m.seat===hostSeat(g))))fail(403,'host_only');
   g.hostSeat=seat;
  }
  if(g.phase!=='setup')fail(409,'already_started');
  const m=await query('SELECT seat FROM pilehead_members WHERE code=$1 ORDER BY seat',[r.code]);
  if(m.length!==humanCount(g)||m.some((p,i)=>p.seat!==i)||!g.setupReady.every(Boolean))fail(409,'waiting_for_players');
  E.start(g);
 }
 else if(b.action==='rematch'||b.action==='rematch-ready'){
  if(g.phase!=='over')fail(409,'game_not_finished');
  if(tournamentLimit(g)!==null&&(g.round||1)>=tournamentLimit(g))fail(409,'tournament_complete');
  // Every human chooses when to leave the result screen, including endless rooms.
  if(b.action==='rematch-ready'&&typeof b.ready!=='boolean')fail(400,'bad_ready');
  g.rematchReady=Array.from({length:humanCount(g)},(_,i)=>g.rematchReady?.[i]===true);
  g.rematchReady[seat]=b.action==='rematch'||b.ready;
  if(g.rematchReady.every(Boolean)){
  // In STACK the first player to get rid of their cards wins this round,
  // whereas the final player still holding cards is the PILEHEAD.
  const winner=g.finishedOrder?.[0];
  const standings=Standings.record(g);
  const next=freshGame({players:g.people.length,humans:humanCount(g),bots:botSeats(g).length,
   round:(g.round||1)+1,starterSeat:Number.isInteger(winner)?winner:null,
   endgameRule:g.endgameRule==='final-duel'?'final-duel':'classic',roundLimit:tournamentLimit(g),ruleSet:'under-five'});
  next.roomStandings=standings;
  delete g.assistedRound;
  Object.assign(g,next);
  }
 }
 else if(b.action==='advance'){
  if(g.phase!=='play')fail(409,'not_started');
  const bots=botSeats(g);
  const followBot=bots.find(bot=>E.followUpOptions(g,bot).length);
  const slammer=bots.find(bot=>E.slamOptions(g,bot).length);
  if(g.pendingDump){
   if(!bots.includes(g.pendingDump.seat))fail(409,'dump_target_pending');
   E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));
  }
  else if(followBot!==undefined)E.move(g,followBot,E.followUpOptions(g,followBot)[0]);
  else if(slammer!==undefined)E.move(g,slammer,E.slamOptions(g,slammer)[0]);
  else if(bots.includes(g.turn))E.move(g,g.turn,E.choose(g,g.turn,['greedy','saver','random'][g.turn%3]));
  else fail(409,'not_bot_turn');
 }
 else if(!cardAction(g,seat,b))fail(400,'unknown_action');
 Deadlines.advance(r.state,g);
 E.invariant(g);
 Standings.record(g); // finalized once in the same revision-checked room update
  // Online clients use the recent 24 events; bound persisted history to avoid JSONB growth.
  if(g.events.length>96)g.events.splice(0,g.events.length-96);
  const status=g.tournamentWithdrawal||g.phase==='over'?'finished':g.phase==='play'?'playing':'lobby';
 const receipt=!g.assistedRound&&g.version!==E.EXPERIMENTAL_VERSION&&RoundHistory.enabled(env)?RoundHistory.receipt(r.state,g):null;
 const args=[JSON.stringify(g),status,r.code,r.revision];
 // The terminal state and its receipt must commit together, or neither does.
 const rows=receipt?await query(Progression.eligible(g,env)?(Progression.rewardsEnabled(env)?Progression.SQL.archiveWithRewards:Progression.SQL.archive):PrivateHistory.available(g,env)?PrivateHistory.SQL.archive:RoundHistory.ARCHIVE_ROUND_SQL,[...args,...RoundHistory.params(receipt)]):
  await query(RoundHistory.UPDATE_ROOM_SQL,args);
 if(!rows.length)fail(409,'stale_revision');return view(rows[0],seat,env)}
// Resolve overdue public rooms by server clock and revision CAS. A concurrent
// winning mutation is re-read rather than overwritten. No fabricated results.
async function settleDeadline(r,req){
 if(r.state.publicMatch!==true||!Deadlines.expired(r.state))return null;
 const g=structuredClone(r.state);
 if(!Deadlines.withdraw(g))return null;
 E.invariant(g);Standings.record(g);
 const rows=await query(RoundHistory.UPDATE_ROOM_SQL,[JSON.stringify(g),'finished',r.code,r.revision]);
 if(rows.length)return rows[0];
 const current=await loadAuthenticated(r.code,req);
 if(Deadlines.expired(current.r.state))fail(409,'stale_revision');
 return current.r;
}
// Ephemeral reactions live in bounded room JSON rather than adding a schema
// migration. SQL appends atomically without changing the gameplay revision.
async function realtimeReact(room,seat,kind){
 if(!REACTION_TYPES.has(kind))fail(400,'invalid_reaction');
 const id=code(room),r=await load(id);
 if(r.state.tournamentWithdrawal)fail(409,'tournament_withdrawn');
 if(r.state.phase==='setup')fail(409,'not_started');
 if(!Number.isInteger(seat)||seat<0||(Smart.is(r.state)?!Smart.isHuman(r.state,seat):seat>=humanCount(r.state)))fail(403,'not_member');
 const bucket=h(['react',id,seat,Math.floor(Date.now()/10000)].join(':'));
 const hits=await query("INSERT INTO pilehead_rate_limits(bucket,hits,expires_at) VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=pilehead_rate_limits.hits+1 RETURNING hits",[bucket]);
 if(Number(hits[0]?.hits)>4)fail(429,'rate_limited');
 const reaction={id:crypto.randomUUID(),seat,kind,at:Date.now()};
 const rows=await query(`UPDATE pilehead_rooms SET
 state=jsonb_set(state,'{reactionEvents}',
 (SELECT COALESCE(jsonb_agg(event ORDER BY ord),'[]'::jsonb) FROM
 (SELECT event,ord FROM jsonb_array_elements(COALESCE(pilehead_rooms.state->'reactionEvents','[]'::jsonb) || $2::jsonb)
  WITH ORDINALITY AS x(event,ord) ORDER BY ord DESC LIMIT 24) recent)),
 updated_at=now() WHERE code=$1 AND expires_at>now() RETURNING code`,[id,JSON.stringify(reaction)]);
 if(!rows.length)fail(410,'room_expired');
 return reaction;
}
module.exports=async function handler(req,res){const send=(status,data)=>{res.status(status);res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');return res.json(data)};
 try{if(req.method==='GET'&&req.query?.health==='1'){
  const rows=await query('SELECT 1 AS ready');return send(200,{ok:rows[0]?.ready===1,service:'pilehead-rooms'});
 }
 // Public lobby facts. The edge may share one answer for a few seconds, so a
 // busy lobby costs one small query, not one per visitor.
 if(req.method==='GET'&&req.query?.quick==='1'){
  const env=await Runtime.load(),open=smartEnabled(env);
  const people=open?Number((await query(SmartStore.SQL.people))[0]?.people??0):0;
  res.status(200);res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','public, max-age=0, s-maxage=5, stale-while-revalidate=10');
  return res.json({ok:true,open,people});
 }
 // Keep Classic same-origin, and allow exactly one explicitly configured
  // Next.js frontend origin. No wildcard CORS and no browser credentials.
  if(req.headers.origin){
   let parsed;try{parsed=new URL(req.headers.origin)}catch{fail(403,'bad_origin')}
   const ownHost=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();
   const trusted=String(process.env.STACK_WEB_ORIGIN||'').trim().replace(/[/]$/,'');
   const external=Boolean(trusted&&parsed.origin===trusted);
   if(parsed.host!==ownHost&&!external)fail(403,'bad_origin');
   if(external){
    res.setHeader('Access-Control-Allow-Origin',trusted);
    res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
   }
  }
  if(req.method==='OPTIONS'){res.status(204);return res.end()}
  if(req.method!=='POST')return send(405,{ok:false,error:'method_not_allowed'});
  if(Number(req.headers['content-length']||0)>4096)fail(413,'too_large');
  if(!/^application\/json(?:\s*;|\s*$)/i.test(String(req.headers['content-type']||'')))fail(415,'json_required');
  let b=req.body;
  if(typeof b==='string'){
   if(Buffer.byteLength(b)>4096)fail(413,'too_large');
   try{b=JSON.parse(b)}catch{fail(400,'bad_json')}
  }
  if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'bad_json');
  let encoded;try{encoded=JSON.stringify(b)}catch{fail(400,'bad_json')}
  if(typeof encoded!=='string')fail(400,'bad_json');
  if(Buffer.byteLength(encoded)>4096)fail(413,'too_large');
  db();const env=await Runtime.load();if(b.action==='create')return send(201,await create(req,b,env));if(b.action==='join')return send(201,await join(req,b,env));if(b.action==='quick-join')return send(201,await quickJoin(req,b,env));
  requireSession(req);
  let {r,seat}=await loadAuthenticated(code(b.code),req);
   if(Smart.is(r.state)){
   const now=await smartSettle(r,req,env);r=now.r;
   if(!Smart.holds(r.state,seat,h(requireSession(req)[1])))fail(403,'not_member');
   if(!['state','presence','react','history-status','history-link','history-unlink'].includes(b.action))return send(200,await smartMutation(r,seat,b,env,req));
  }
  const settled=await settleDeadline(r,req);
  if(settled){r=settled;if(b.action!=='state'&&r.state.tournamentWithdrawal)fail(409,'tournament_withdrawn');}
  if(b.action!=='state'&&b.action!=='react')await seatWriteQuota(r.code,seat);
  if(['history-status','history-link','history-unlink'].includes(b.action)){
   if(!PrivateHistory.available(r.state,env)||!PrivateHistory.sameOrigin(req.headers,env))fail(403,'history_unavailable');
   if(!Number.isInteger(b.round)||b.round!==(r.state.round??1))fail(409,'stale_revision');
   const account=PrivateHistory.accountDigest(req.headers.cookie);
   const roomToken=h(requireSession(req)[1]);
   const args=[r.code,roomToken,account,b.round];
   if(b.action==='history-status'){
    const [status]=await query(Progression.configured(env)?Progression.SQL.status:PrivateHistory.SQL.status,args);
    const canReadReward=Progression.rewardsEnabled(env)&&Progression.eligible(r.state,env)&&r.state.phase==='over'&&status?.signed_in===true&&status?.linked===true&&status?.progression_selected===true;
     const reward=canReadReward?Progression.rewardSnapshot((await query(Progression.SQL.reward,args))[0]):null;
     return send(200,{ok:true,signedIn:status?.signed_in===true,linked:status?.linked===true,progressionSelected:status?.progression_selected===true,...(reward?{roundReward:reward}:{})});
   }
   if(!account)fail(401,'account_required');
   if(b.confirm!==true||!Number.isInteger(b.revision))fail(400,'history_confirmation_required');
   if(b.action==='history-link'&&r.state.phase!=='setup')fail(409,'history_round_started');
   if(b.action==='history-unlink'&&!['setup','play'].includes(r.state.phase))fail(409,'history_round_finished');
   const earn=b.action==='history-link'&&b.progression===true;
   if(b.progression!==undefined&&typeof b.progression!=='boolean')fail(400,'history_confirmation_required');
   if(earn&&!Progression.eligible(r.state,env))fail(409,'progression_unavailable');
   const rows=await query(b.action==='history-link'?(earn?Progression.SQL.link:PrivateHistory.SQL.link):PrivateHistory.SQL.unlink,[...args,b.revision]);
   if(!rows.length)fail(409,'history_conflict');
   return send(200,{ok:true,signedIn:true,linked:b.action==='history-link',progressionSelected:earn});
  }
  if(b.action==='presence'){
   if(typeof b.away!=='boolean')fail(400,'bad_presence');
   await query('UPDATE pilehead_members SET last_seen_at=now(),is_away=$3 WHERE code=$1 AND seat=$2',
    [r.code,seat,b.away]);
   return send(200,{ok:true});
  }
  if(b.action==='react')return send(200,{ok:true,code:r.code,reaction:await realtimeReact(r.code,seat,b.kind)});
  if(b.action==='state'){
   if(b.heartbeat===true)await query('UPDATE pilehead_members SET last_seen_at=now(),is_away=false WHERE code=$1 AND seat=$2',[r.code,seat]);
   return send(200,await view(r,seat,env));
  }
  return send(200,await mutation(r,seat,b,env))
 }catch(e){if(e.status)return send(e.status,{ok:false,error:e.code});if(e.code==='23505')return send(409,{ok:false,error:'room_conflict_retry'});
  console.error('PILEHEAD backend request failed');return send(503,{ok:false,error:'service_unavailable'})}}

module.exports.realtimeAuth=async function realtimeAuth(room,token){
 const req={headers:{authorization:typeof token==='string'?'Bearer '+token:''}};
 requireSession(req);
 const {r,seat}=await loadAuthenticated(code(room),req);
 await query('UPDATE pilehead_members SET last_seen_at=now(),is_away=false WHERE code=$1 AND seat=$2',[r.code,seat]);
 return{code:r.code,seat,revision:Number(r.revision),reactions:recentReactions(r.state)};
};
module.exports.realtimeSnapshot=async function realtimeSnapshot(room){
 // Lightweight cross-instance check; do not transfer the hidden game state.
 const rows=await query("SELECT revision,state->'reactionEvents' AS reaction_events,expires_at FROM pilehead_rooms WHERE code=$1",[code(room)]);
 if(!rows.length)fail(404,'room_not_found');
 if(new Date(rows[0].expires_at)<=new Date())fail(410,'room_expired');
 return{revision:Number(rows[0].revision),reactions:recentReactions({reactionEvents:rows[0].reaction_events})};
};
// Batch public-only revision reads to avoid one database query per live room.
module.exports.realtimeSnapshots=async function realtimeSnapshots(codes){
 if(!Array.isArray(codes)||!codes.length)return[];
 if(codes.length>100)fail(400,'too_many_rooms');
 const ids=[...new Set(codes)];
 const rows=await query("SELECT code,revision,state->'reactionEvents' AS reaction_events,expires_at FROM pilehead_rooms WHERE code=ANY($1::varchar(8)[])",[ids]);
 return rows.map(row=>({code:row.code,revision:Number(row.revision),
  expired:new Date(row.expires_at)<=new Date(),
  reactions:recentReactions({reactionEvents:row.reaction_events})}));
};
module.exports.realtimeReact=realtimeReact;
