'use strict';
const {digest}=require('./account-store.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS=Object.freeze({'rivalry-status':'status','rivalry-enable':'enable','rivalry-disable':'disable'});
const SQL='SELECT public.pileheads_rivalry_action($1::text,$2::text,$3::uuid) AS result';
function validAction(b){return !!b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===2&&typeof b.action==='string'&&Object.hasOwn(ACTIONS,b.action)&&typeof b.id==='string'&&UUID.test(b.id)}
function project(x){
 if(x?.ok!==true||typeof x.active!=='boolean'||typeof x.optedIn!=='boolean')return {ok:false};
 if(!x.active)return {ok:true,active:false,optedIn:x.optedIn};
 const s=x.stats;
 if(x.optedIn!==true||x.windowDays!==90||!s||![s.games,s.wins,s.losses,s.streak].every(Number.isSafeInteger)||s.games<0||s.wins<0||s.losses<0||s.wins+s.losses!==s.games||Math.abs(s.streak)>s.games||!Array.isArray(s.recent)||s.recent.length!==Math.min(s.games,5)||!s.recent.every(v=>v==='W'||v==='L'))return {ok:false};
 if(s.games===0?s.streak!==0:s.streak===0||(s.streak>0)!==(s.recent[0]==='W')||s.streak>s.wins||-s.streak>s.losses)return {ok:false};
 return {ok:true,active:true,optedIn:true,windowDays:90,stats:{games:s.games,wins:s.wins,losses:s.losses,streak:s.streak,recent:[...s.recent]}};
}
function createRivalries(query){return async(raw,b)=>{
 if(!validAction(b))return {ok:false};const key=digest(raw);if(!key)return {ok:false};
 const [row]=await query(SQL,[key,ACTIONS[b.action],b.id]);return project(row?.result);
}}
module.exports={SQL,validAction,project,createRivalries};
