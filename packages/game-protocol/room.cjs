"use strict";
const {isReaction}=require("./reaction.cjs");
// Minimal render-safe public snapshot contract, not engine authority.
// Allow additive fields and historical optional features during rolling releases.
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const text=v=>typeof v==="string";
const bool=v=>typeof v==="boolean";
const list=(v,guard)=>Array.isArray(v)&&v.every(guard);
const optional=(v,guard)=>v===undefined||guard(v);
const nullable=(v,guard)=>v===null||guard(v);
const actions=["reset","ghost","under","skip","burn","dump"];
const cardFace=v=>object(v)&&(v.kind==="number"?int(v.rank)&&v.rank>=1&&v.rank<=10:v.kind==="action"&&actions.includes(v.action));
const card=v=>cardFace(v)&&int(v.id);
const move=v=>object(v)&&["play","take","slam","followup","counter-dump","counter-pass"].includes(v.type)&&optional(v.source,s=>["hand","up","down"].includes(s))&&optional(v.ids,ids=>list(ids,int))&&optional(v.index,int)&&optional(v.target,int);
function isRoomResponse(v,expectedCode){
 if(!object(v)||v.ok!==true||!text(v.code)||!/^[A-HJ-NP-Z2-9]{8}$/.test(v.code)||(expectedCode!==undefined&&v.code!==expectedCode)||!int(v.revision)||!int(v.capacity)||v.capacity<2||v.capacity>5||!int(v.me)||v.me>=v.capacity||!bool(v.host)||!text(v.status)||!optional(v.session,text))return false;
 const seat=s=>int(s)&&s<v.capacity;
 if(!list(v.members,m=>object(m)&&seat(m.seat)&&text(m.name)&&text(m.presence)))return false;
 const g=v.game;
 if(!object(g)||!["setup","play","over"].includes(g.phase)||!seat(g.turn)||!int(g.moves)||!int(g.round)||g.round<1||!int(g.stockCount)||!int(g.ashesCount))return false;
 if(!list(g.pile,card)||!nullable(g.limit,l=>object(l)&&["under","min"].includes(l.type)&&optional(l.value,int))||!nullable(g.pendingDump,p=>object(p)&&seat(p.seat))||!nullable(g.loser,seat)||!list(g.finishedOrder,seat)||!list(g.botSeats,seat))return false;
 if(!Array.isArray(g.players)||g.players.length!==v.capacity||!g.players.every((p,i)=>object(p)&&p.seat===i&&bool(p.out)&&int(p.handCount)&&int(p.downCount)&&int(p.pickups)&&list(p.up,card)&&p.down===undefined&&(i===v.me?list(p.hand,card)&&list(p.blindSlots,int):p.hand===undefined&&p.blindSlots===undefined)))return false;
 return list(g.events,e=>object(e)&&text(e.type)&&seat(e.seat))&&list(g.legal,move)&&list(g.slam,move)&&list(g.followup,move)&&list(g.setupReady,bool)&&g.setupReady.length===v.capacity&&optional(g.reactions,r=>list(r,isReaction))&&optional(g.blindReveal,r=>nullable(r,x=>object(x)&&seat(x.seat)&&cardFace(x.card)&&int(x.move)&&int(x.expiresAt)));
}
module.exports={isRoomResponse};
