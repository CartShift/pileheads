'use strict';
const {digest}=require('./account-store.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE=/^[A-HJ-NP-Z2-9]{8}$/;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const PREFIX='rivalry-extended-';
const SQL='SELECT public.pileheads_rivalry_extended_action($1::text,$2::text,$3::uuid,$4::text,$5::text,$6::integer) AS result';
function validAction(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.action!=='string'||!b.action.startsWith(PREFIX))return false;
 const a=b.action.slice(PREFIX.length),n=Object.keys(b).length;
 if(a==='list')return n===1;
 const room=typeof b.code==='string'&&CODE.test(b.code)&&typeof b.roomToken==='string'&&TOKEN.test(b.roomToken);
 if(a==='round')return n===4&&room&&Number.isInteger(b.round)&&b.round>=1&&b.round<=2147483647;
 if(typeof b.id!=='string'||!UUID.test(b.id))return false;
 if(a==='challenge')return n===4&&room;
 return ['status','enable','disable','dismiss','cancel'].includes(a)&&n===2;
}
function stats(s){
 if(!s||![s.games,s.higher,s.duels,s.duelWins,s.groupGames,s.groupHigher,s.streak].every(Number.isSafeInteger)||[s.games,s.higher,s.duels,s.duelWins,s.groupGames,s.groupHigher].some(n=>n<0)||s.duels+s.groupGames!==s.games||s.duelWins>s.duels||s.groupHigher>s.groupGames||s.higher!==s.duelWins+s.groupHigher||Math.abs(s.streak)>s.games||!Array.isArray(s.recent)||s.recent.length!==Math.min(s.games,5)||!s.recent.every(v=>v==='W'||v==='L'))return null;
 if(s.games===0?s.streak!==0:s.streak===0||(s.streak>0)!==(s.recent[0]==='W')||s.streak>s.higher||-s.streak>s.games-s.higher)return null;
 return {games:s.games,higher:s.higher,duels:s.duels,duelWins:s.duelWins,groupGames:s.groupGames,groupHigher:s.groupHigher,streak:s.streak,recent:[...s.recent]};
}
function project(x,a){
 if(x?.ok!==true)return {ok:false};
 if(a==='status'||a==='enable'){
  if(typeof x.active!=='boolean'||typeof x.optedIn!=='boolean'||(x.active&&!x.optedIn))return {ok:false};
  const s=x.active?stats(x.stats):null;return x.active&&!s?{ok:false}:{ok:true,active:x.active,optedIn:x.optedIn,stats:s,...(typeof x.automatic==='boolean'?{automatic:x.automatic}:{})};
 }
 if(a==='list'||a==='round'){
  if(!Array.isArray(x.rivals)||x.rivals.length>50)return {ok:false};
  const rivals=[];for(const r of x.rivals){const s=stats(r?.stats);if(!s||typeof r.id!=='string'||!UUID.test(r.id)||typeof r.name!=='string'||r.name.length>24||r.name.length<1)return {ok:false};const rr=r.roundResult;if(a==='round'&&(!rr||typeof rr.higher!=='boolean'||!Number.isInteger(rr.players)||rr.players<2||rr.players>5))return {ok:false};rivals.push({id:r.id,name:r.name,stats:s,challenge:a==='list'&&typeof r.challenge==='string'&&CODE.test(r.challenge)?r.challenge:null,outgoing:a==='list'&&r.outgoing===true,...(a==='round'?{roundResult:{higher:rr.higher,players:rr.players}}:{})});}
  return {ok:true,rivals};
 }
 return {ok:true};
}
function createExtendedRivalries(query){return async(raw,b)=>{
 if(!validAction(b))return {ok:false};const key=digest(raw);if(!key)return {ok:false};
 const a=b.action.slice(PREFIX.length);
 const [row]=await query(SQL,[key,a,b.id??null,b.code??null,b.roomToken?digest(b.roomToken):null,b.round??null]);
 return project(row?.result,a);
}}
module.exports={SQL,validAction,stats,project,createExtendedRivalries};
