'use strict';
const crypto=require('node:crypto'),{digest}=require('./account-store.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const name=v=>typeof v==='string'&&v===v.normalize('NFC').trim()&&v.length>=1&&v.length<=32&&!/[<>\p{C}\p{Zl}\p{Zp}]/u.test(v);
const id=v=>typeof v==='string'&&UUID.test(v);
function validAction(b){
 if(!b||typeof b!=='object'||Array.isArray(b))return false;
 const n=Object.keys(b).length;
 if(b.action==='club-list')return n===1;
 if(b.action==='club-create')return n===2&&name(b.name);
 if(b.action==='club-join')return n===2&&typeof b.code==='string'&&TOKEN.test(b.code);
 if(['club-invite','club-revoke','club-leave','club-roster'].includes(b.action))return n===2&&id(b.id);
 if(b.action==='club-delete')return n===3&&id(b.id)&&b.confirm===true;
 if(b.action==='club-remove')return n===3&&id(b.id)&&id(b.member);
 return false;
}
const SQL="SELECT public.pileheads_club_action($1,$2,$3::uuid,$4) AS result";
function createClubs(query){return async(raw,b)=>{
 const key=digest(raw);if(!key||!validAction(b))return {ok:false};
 const invite=b.action==='club-invite'?crypto.randomBytes(32).toString('base64url'):null;
 const value=invite?digest(invite):b.action==='club-join'?digest(b.code):b.name??b.member??null;
 const [row]=await query(SQL,[key,b.action,b.id??null,value]);
 const r=row?.result;if(r?.ok!==true)return {ok:false};
 if(invite)return {ok:true,code:invite};
 return r;
}}
module.exports={SQL,validAction,createClubs};
