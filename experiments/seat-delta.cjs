'use strict';
// Node-only experiment. Inputs MUST be independently authorized, server-redacted
// room views from the same authenticated session. Never use raw engine state
// or a baseline supplied by a client. No cache, I/O or production integration.
const {createHash}=require('node:crypto');
const forbidden=new Set(['__proto__','constructor','prototype']);
function canonical(value){
 if(value===null||typeof value==='boolean'||typeof value==='string')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value))){
  return Object.fromEntries(Object.keys(value).sort().map(k=>{if(forbidden.has(k))throw Error('unsafe_key');return [k,canonical(value[k])]}));
 }
 throw Error('invalid_json');
}
const json=value=>JSON.stringify(canonical(value));
const bytes=value=>Buffer.byteLength(JSON.stringify(value));
const digest=value=>createHash('sha256').update(json(value)).digest('hex');
const ROOT=new Set(['ok','code','revision','capacity','humanCount','botCount','status','expiresAt','me','host','historyAvailable','progressionAvailable','members','game']);
const GAME=new Set('phase turn moves stockCount rulesVersion endgameRule omitSkip round humanCount botSeats standings roundLimit tournamentWithdrawal publicMatch deadline rematchReady starterSeat starterReason startedAt blindReveal botFollowupReady botSlamReady pile ashesCount limit slamOpen pendingDump pendingCounter setupReady loser finishedOrder reactions players events legal slam followup'.split(' '));
const PLAYER=new Set('seat out up handCount downCount pickups hand blindSlots'.split(' '));
function fields(object,allowed){if(!object||typeof object!=='object'||Array.isArray(object)||Object.keys(object).some(k=>!allowed.has(k)))throw Error('unexpected_projection');}
function snapshot(view){
 // Normalize the actual JSON wire representation (dates, omitted undefined).
 const s=canonical(JSON.parse(JSON.stringify(view)));
 fields(s,ROOT);fields(s.game,GAME);
 if(s.ok!==true||typeof s.code!=='string'||!/^[A-HJ-NP-Z2-9]{8}$/.test(s.code)||!Number.isSafeInteger(s.revision)||s.revision<0||!Number.isInteger(s.me)||s.me<0||s.me>4||!Array.isArray(s.game.players))throw Error('invalid_projection');
 const seats=new Set();
 for(const p of s.game.players){fields(p,PLAYER);if(!Number.isInteger(p.seat)||p.seat<0||p.seat>4||seats.has(p.seat))throw Error('invalid_seat');seats.add(p.seat);if(p.seat!==s.me&&('hand'in p||'blindSlots'in p))throw Error('private_projection');}
 if(!seats.has(s.me))throw Error('missing_seat');
 return s;
}
function sameSeat(a,b){return a.code===b.code&&a.me===b.me;}
function diff(a,b,skip){const set={},remove=[];for(const k of Object.keys(b)){if(k!==skip&&(!Object.hasOwn(a,k)||json(a[k])!==json(b[k])))set[k]=b[k];}for(const k of Object.keys(a)){if(k!==skip&&!Object.hasOwn(b,k))remove.push(k);}return {set,remove};}
function encode(previous,next,baseDigest){
 const b=snapshot(next),target=digest(b),full={v:1,kind:'full',target,view:b};
 if(!previous||typeof baseDigest!=='string')return full;
 const a=snapshot(previous),base=digest(a);
 if(!sameSeat(a,b)||a.revision>b.revision||base!==baseDigest)return full;
 if(base===target)return {v:1,kind:'unchanged',base,target};
 const delta={v:1,kind:'delta',base,target,root:diff(a,b,'game'),game:diff(a.game,b.game)};
 return bytes(delta)<bytes(full)?delta:full;
}
function patch(object,change,allowed,skip){
 if(!change||!Array.isArray(change.remove)||!change.set||typeof change.set!=='object'||Array.isArray(change.set))throw Error('invalid_delta');
 const out={...object},keys=[...Object.keys(change.set),...change.remove];
 if(keys.some(k=>typeof k!=='string'||!allowed.has(k)||k===skip)||new Set(keys).size!==keys.length)throw Error('invalid_delta_key');
 for(const k of change.remove)delete out[k];for(const k of Object.keys(change.set))out[k]=change.set[k];return out;
}
function apply(previous,envelope,expected){
 if(!envelope||envelope.v!==1||!expected||typeof expected.code!=='string'||!Number.isInteger(expected.me))throw Error('invalid_envelope');
 const a=previous?snapshot(previous):null;
 let b;
 if(envelope.kind==='full')b=snapshot(envelope.view);
 else{
  if(!a||digest(a)!==envelope.base)throw Error('full_snapshot_required');
  if(envelope.kind==='unchanged')b=a;
  else if(envelope.kind==='delta')b=snapshot({...patch(a,envelope.root,ROOT,'game'),game:patch(a.game,envelope.game,GAME)});
  else throw Error('invalid_envelope');
 }
 if(b.code!==expected.code||b.me!==expected.me||(a&&(!sameSeat(a,b)||b.revision<a.revision))||digest(b)!==envelope.target)throw Error('full_snapshot_required');
 return b;
}
module.exports={encode,apply,snapshot,digest,bytes};
