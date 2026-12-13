'use strict';
// A single statement makes room+host creation indivisible, even when a
// member insert fails. Both writable CTEs depend on the created row.
const CREATE_ROOM_SQL=`WITH created AS (
 INSERT INTO pilehead_rooms(code,capacity,status,state)
 VALUES($1,$2,'lobby',$3::jsonb)
 RETURNING code,capacity,revision,status,state,expires_at
), seated AS (
 INSERT INTO pilehead_members(code,seat,display_name,token_hash)
 SELECT code,0,$4,$5 FROM created RETURNING code
)
SELECT created.* FROM created JOIN seated USING(code)`;
// Serialize a join against room updates/expiry cleanup. A concurrent join
// can still encounter a seat conflict under statement snapshot semantics;
// callers retry the statement with a fresh snapshot. Never join a finished,
// started or expired room using a stale initial read.
const JOIN_ROOM_SQL=`WITH joinable AS MATERIALIZED (
 SELECT code,capacity,revision,status,state,expires_at FROM pilehead_rooms
 WHERE code=$1::varchar(8) AND status='lobby' AND expires_at>now() FOR UPDATE
), seated AS (
 INSERT INTO pilehead_members(code,seat,display_name,token_hash)
 SELECT j.code,x,$2,$3 FROM joinable j CROSS JOIN generate_series(0,$4::integer-1) x
 WHERE NOT EXISTS(SELECT 1 FROM pilehead_members m WHERE m.code=j.code AND m.seat=x)
 ORDER BY x LIMIT 1 ON CONFLICT (code,seat) DO NOTHING RETURNING code,seat
)
SELECT joinable.*,seated.seat AS joined_seat FROM joinable JOIN seated USING(code)`;
// Bind only a verified account with an approved rivalry, atomically with the seat.
const CREATE_RIVALRY_ROOM_SQL=CREATE_ROOM_SQL.replace('WITH created AS (','WITH bound AS MATERIALIZED (SELECT public.pileheads_friend_stats_account($6::text) AS account_id), created AS (')
 .replace('INSERT INTO pilehead_members(code,seat,display_name,token_hash)','INSERT INTO pilehead_members(code,seat,display_name,token_hash,rivalry_account_id,rivalry_room_instance_id,rivalry_bound_at)')
 .replace('SELECT code,0,$4,$5 FROM created','SELECT code,0,$4,$5,bound.account_id,CASE WHEN bound.account_id IS NOT NULL THEN (created.state->>\'roomInstanceId\')::uuid END,CASE WHEN bound.account_id IS NOT NULL THEN clock_timestamp() END FROM created CROSS JOIN bound');
const JOIN_RIVALRY_ROOM_SQL=JOIN_ROOM_SQL.replace('WITH joinable AS MATERIALIZED (','WITH bound AS MATERIALIZED (SELECT public.pileheads_friend_stats_account($5::text) AS account_id), joinable AS MATERIALIZED (')
 .replace('INSERT INTO pilehead_members(code,seat,display_name,token_hash)','INSERT INTO pilehead_members(code,seat,display_name,token_hash,rivalry_account_id,rivalry_room_instance_id,rivalry_bound_at)')
 .replace('SELECT j.code,x,$2,$3 FROM joinable j CROSS JOIN generate_series','SELECT j.code,x,$2,$3,bound.account_id,CASE WHEN bound.account_id IS NOT NULL THEN (j.state->>\'roomInstanceId\')::uuid END,CASE WHEN bound.account_id IS NOT NULL THEN clock_timestamp() END FROM joinable j CROSS JOIN bound CROSS JOIN generate_series');
module.exports={CREATE_ROOM_SQL,JOIN_ROOM_SQL,CREATE_RIVALRY_ROOM_SQL,JOIN_RIVALRY_ROOM_SQL};
