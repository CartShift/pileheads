'use strict';
const {digest}=require('./account-store.cjs');
const CODE=/^[A-HJ-NP-Z2-9]{8}$/;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const PREFIX='friend-room-';
const SQL='SELECT public.pileheads_table_friend_action($1::text,$2::text,$3::text,$4::text,$5::integer,$6::integer) AS result';
function validAction(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.action!=='string'||!b.action.startsWith(PREFIX)||typeof b.code!=='string'||!CODE.test(b.code)||typeof b.roomToken!=='string'||!TOKEN.test(b.roomToken)||!Number.isInteger(b.round)||b.round<1||b.round>2147483647)return false;
 const a=b.action.slice(PREFIX.length),n=Object.keys(b).length;
 return a==='status'?n===4:['send','accept','decline','cancel'].includes(a)&&n===5&&Number.isInteger(b.seat)&&b.seat>=0&&b.seat<=4;
}
function createTableFriends(query){return async(raw,b)=>{
 if(!validAction(b))return {ok:false};const key=digest(raw);if(!key)return {ok:false};
 const action=b.action.slice(PREFIX.length);const [row]=await query(SQL,[key,action,b.code,digest(b.roomToken),b.round,b.seat??null]);
 const x=row?.result;if(x?.ok!==true)return {ok:false};
 if(action!=='status')return {ok:true};
 if(!Array.isArray(x.seats)||x.seats.length>4||!x.seats.every(s=>Number.isInteger(s?.seat)&&s.seat>=0&&s.seat<=4&&['available','received','sent','connected'].includes(s.state))||new Set(x.seats.map(s=>s.seat)).size!==x.seats.length)return {ok:false};
 return {ok:true,seats:x.seats.map(s=>({seat:s.seat,state:s.state}))};
}}
module.exports={SQL,validAction,createTableFriends};
