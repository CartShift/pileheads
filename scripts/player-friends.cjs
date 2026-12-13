'use strict';
const crypto=require('node:crypto'),{digest}=require('./account-store.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const actor="SELECT account_id FROM pileheads_account_sessions WHERE token_hash=$1 AND expires_at>now()";
const SQL={
 stats:'SELECT public.pileheads_friend_stats_action($1::text,$2::text,$3::text) AS result',
 invite:`INSERT INTO pileheads_friend_invites(owner_id,token_hash,expires_at)
 SELECT account_id,$2,now()+interval '24 hours' FROM (${actor}) actor
 ON CONFLICT(owner_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at RETURNING expires_at`,
 revoke:`DELETE FROM pileheads_friend_invites i USING (${actor}) actor WHERE i.owner_id=actor.account_id RETURNING 1`,
 accept:`WITH actor AS MATERIALIZED (${actor}), consumed AS (
 DELETE FROM pileheads_friend_invites i USING actor
 WHERE i.token_hash=$2 AND i.expires_at>now() AND i.owner_id<>actor.account_id RETURNING i.owner_id
 ), connected AS (
 INSERT INTO pileheads_friendships(account_a,account_b)
 SELECT least(actor.account_id,consumed.owner_id),greatest(actor.account_id,consumed.owner_id)
 FROM actor CROSS JOIN consumed ON CONFLICT(account_a,account_b) DO NOTHING
 ) SELECT count(*)::integer AS accepted FROM consumed`,
 list:`SELECT f.id,a.display_name,f.created_at FROM (${actor}) actor
 JOIN pileheads_friendships f ON actor.account_id IN(f.account_a,f.account_b)
 JOIN pileheads_accounts a ON a.id=CASE WHEN f.account_a=actor.account_id THEN f.account_b ELSE f.account_a END
 WHERE ($2::uuid IS NULL OR f.id>$2::uuid) ORDER BY f.id LIMIT 51`,
 remove:`DELETE FROM pileheads_friendships f USING (${actor}) actor
 WHERE f.id=$2::uuid AND actor.account_id IN(f.account_a,f.account_b) RETURNING f.id`
};
function validAction(b){const n=Object.keys(b).length;
 if(['friend-invite','friend-revoke','friend-invite-stats','friend-revoke-stats'].includes(b.action))return n===1;
 if(b.action==='friend-list')return n===1||(n===2&&typeof b.after==='string'&&UUID.test(b.after));
 if(['friend-accept','friend-accept-stats'].includes(b.action))return n===2&&typeof b.code==='string'&&TOKEN.test(b.code);
 if(b.action==='friend-remove')return n===2&&typeof b.id==='string'&&UUID.test(b.id);
 return false;
}
function createFriends(query){return async(raw,b)=>{
 const key=digest(raw);if(!key||!validAction(b))return {ok:false};
 if(b.action==='friend-invite-stats'){
  const code=crypto.randomBytes(32).toString('base64url');const [row]=await query(SQL.stats,[key,'invite',digest(code)]);
  return row?.result?.ok===true?{ok:true,code,expiresAt:row.result.expiresAt}:{ok:false};
 }
 if(b.action==='friend-accept-stats'||b.action==='friend-revoke-stats'){
  const [row]=await query(SQL.stats,[key,b.action==='friend-accept-stats'?'accept':'revoke',b.code?digest(b.code):null]);return {ok:row?.result?.ok===true};
 }
 if(b.action==='friend-invite'){const code=crypto.randomBytes(32).toString('base64url');const [row]=await query(SQL.invite,[key,digest(code)]);return row?{ok:true,code,expiresAt:row.expires_at}:{ok:false}}
 if(b.action==='friend-revoke'){await query(SQL.revoke,[key]);return {ok:true}}
 if(b.action==='friend-accept'){const [r]=await query(SQL.accept,[key,digest(b.code)]);return {ok:Number(r?.accepted)===1}}
 if(b.action==='friend-remove')return {ok:(await query(SQL.remove,[key,b.id])).length===1};
 const rows=await query(SQL.list,[key,b.after??null]);const friends=rows.slice(0,50).map(r=>({id:r.id,name:r.display_name,connectedAt:r.created_at}));return {ok:true,friends,next:rows.length>50?friends.at(-1).id:null};
}}
module.exports={SQL,validAction,createFriends};
