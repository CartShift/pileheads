'use strict';
// Account session + current assignment identify the rival.
// Lock the caller's existing ticket: release deletes that same row. A block
// either commits before release/rejoin, or a stale moderation request fails.
// Neither action changes the current room or the opponent's recovery.
const {digest}=require('./account-store.cjs');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REASONS=Object.freeze(['harassment','suspected_cheating','disruptive_play','other']);
const eligible=`WITH eligible AS MATERIALIZED (
 SELECT q.account_id AS actor,CASE WHEN q.account_id=o.account_a THEN o.account_b ELSE o.account_a END AS rival,o.id AS offer
 FROM pileheads_account_sessions s JOIN pileheads_queue_tickets q ON q.account_id=s.account_id
 JOIN pileheads_match_offers o ON o.id=q.offer_id AND q.account_id IN(o.account_a,o.account_b)
 WHERE s.token_hash=$1 AND s.expires_at>now() AND o.id=$2::uuid AND o.room_code IS NOT NULL
 FOR UPDATE OF q
 )`;
const SQL={
 block:eligible+`, written AS (
 INSERT INTO pileheads_match_blocks(account_id,blocked_account_id)
 SELECT actor,rival FROM eligible ON CONFLICT DO NOTHING
 ) SELECT count(*)::integer AS accepted FROM eligible`,
 report:eligible+`, written AS (
 INSERT INTO pileheads_match_reports(offer_id,reporter_id,reported_id,reason)
 SELECT offer,actor,rival,$3::text FROM eligible ON CONFLICT DO NOTHING
 ) SELECT count(*)::integer AS accepted FROM eligible`,
 listBlocks:`SELECT b.block_id,b.created_at FROM pileheads_account_sessions s
 JOIN pileheads_match_blocks b ON b.account_id=s.account_id
 WHERE s.token_hash=$1 AND s.expires_at>now() AND ($2::uuid IS NULL OR b.block_id>$2::uuid)
 ORDER BY b.block_id LIMIT 51`,
 unblock:`DELETE FROM pileheads_match_blocks b USING pileheads_account_sessions s
 WHERE s.token_hash=$1 AND s.expires_at>now() AND b.account_id=s.account_id AND b.block_id=$2::uuid
 RETURNING b.block_id`,
 // Operator only, no runtime report delete grant. Run in bounded batches.
 expireReports:`WITH candidates AS (
 SELECT offer_id,reporter_id FROM pileheads_match_reports WHERE expires_at<=now() ORDER BY expires_at,offer_id,reporter_id LIMIT 500
 ), removed AS (
 DELETE FROM pileheads_match_reports r USING candidates c
 WHERE r.offer_id=c.offer_id AND r.reporter_id=c.reporter_id AND r.expires_at<=now() RETURNING 1
 ) SELECT count(*) AS deleted FROM removed`
};
function createModeration(query){
 async function apply(sql,raw,offer,reason){
  const key=digest(raw);if(!key||typeof offer!=='string'||!UUID.test(offer))return false;
  const args=reason===undefined?[key,offer]:[key,offer,reason];
  const [row]=await query(sql,args);return Number(row?.accepted)===1;
 }
 return {
  block:(raw,offer)=>apply(SQL.block,raw,offer),
  report:(raw,offer,reason)=>REASONS.includes(reason)?apply(SQL.report,raw,offer,reason):Promise.resolve(false),
  async listBlocks(raw,after=null){
   const key=digest(raw);if(!key||(after!==null&&(typeof after!=='string'||!UUID.test(after))))return {blocks:[],next:null};
   const rows=await query(SQL.listBlocks,[key,after]);
   const blocks=rows.slice(0,50).map(r=>({id:r.block_id,createdAt:r.created_at}));
   return {blocks,next:rows.length>50?blocks.at(-1).id:null};
  },
  async unblock(raw,id){
   const key=digest(raw);if(!key||typeof id!=='string'||!UUID.test(id))return false;
   return (await query(SQL.unblock,[key,id])).length===1;
  }
 };
}
module.exports={SQL,REASONS,createModeration};
