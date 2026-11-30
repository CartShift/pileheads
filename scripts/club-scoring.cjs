'use strict';
// Internal-only deterministic score calculation. No endpoint, persistence or
// permission to interpret personal history as club participation.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==='string'&&UUID.test(v);
function scoreRound(receipt,bindings){
 if(!receipt||!validId(receipt.roomId)||!Number.isSafeInteger(receipt.round)||receipt.round<1||
    !Number.isInteger(receipt.playerCount)||receipt.playerCount<2||receipt.playerCount>5||
    receipt.humanCount!==receipt.playerCount||!Array.isArray(receipt.placements)||
    receipt.placements.length!==receipt.playerCount||new Set(receipt.placements).size!==receipt.playerCount||
    receipt.placements.some(p=>!Number.isInteger(p)||p<1||p>receipt.playerCount)||
    !Array.isArray(bindings)||bindings.length!==receipt.playerCount)return null;
 const n=receipt.playerCount,accounts=new Set(),seats=new Set();
 const first=bindings[0];
 if(!validId(first?.clubId)||!validId(first?.seasonId))return null;
 for(const b of bindings){
  if(!b||b.clubId!==first.clubId||b.seasonId!==first.seasonId||b.roomId!==receipt.roomId||b.round!==receipt.round||
     b.consented!==true||b.activeMember!==true||!validId(b.accountId)||!Number.isInteger(b.seat)||b.seat<0||b.seat>=n||
     accounts.has(b.accountId)||seats.has(b.seat))return null;
  accounts.add(b.accountId);seats.add(b.seat);
 }
 // Equal total points per round across table sizes using a common denominator
 // of 60; normalized share of the available placement pool, not raw N-place.
 const pool=n*(n-1)/2;
 return {clubId:first.clubId,seasonId:first.seasonId,roomId:receipt.roomId,round:receipt.round,
  scores:bindings.map(b=>{const place=receipt.placements[b.seat];return {accountId:b.accountId,seat:b.seat,place,points:60*(n-place)/pool,win:place===1?1:0}}).sort((a,b)=>a.seat-b.seat)};
}
function standings(rounds){
 const seen=new Set(),totals=new Map();let scope=null;
 for(const r of rounds){
  const key=r.roomId+':'+r.round;
  if(seen.has(key))throw Error('duplicate round');
  seen.add(key);
  const s=r.clubId+':'+r.seasonId;
  if(scope!==null&&scope!==s)throw Error('mixed club seasons');
  scope=s;
  for(const p of r.scores){const x=totals.get(p.accountId)||{accountId:p.accountId,points:0,wins:0,rounds:0};x.points+=p.points;x.wins+=p.win;x.rounds++;totals.set(p.accountId,x)}
 }
 const ordered=[...totals.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.accountId.localeCompare(b.accountId));
 return ordered.map((x,i)=>({...x,rank:i&&x.points===ordered[i-1].points&&x.wins===ordered[i-1].wins?ordered.slice(0,i).findIndex(p=>p.points===x.points&&p.wins===x.wins)+1:i+1}));
}
module.exports={scoreRound,standings};
