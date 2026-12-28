'use strict';
// SQL for Quick Play tables. Every write is one statement: the table, the seat
// and the daily totals commit together or not at all.
const COUNTED=`counted AS (
 INSERT INTO pileheads_table_daily AS d(day,metric,hits)
 SELECT (now() AT TIME ZONE 'UTC')::date,m,count(*) FROM saved CROSS JOIN unnest($6::text[]) AS m GROUP BY m ORDER BY m
 ON CONFLICT(day,metric) DO UPDATE SET hits=d.hits+excluded.hits
)`;
const SAVED=`WITH saved AS (
 UPDATE pilehead_rooms SET state=jsonb_set($1::jsonb,'{reactionEvents}',COALESCE(pilehead_rooms.state->'reactionEvents','[]'::jsonb)),
 status=$2,revision=revision+1,updated_at=now(),smart_open=$5::smallint,
 expires_at=CASE WHEN $5::smallint IS NULL THEN now() ELSE expires_at END
 WHERE code=$3 AND revision=$4 AND expires_at>now()
 RETURNING code,capacity,revision,status,state,expires_at
), ${COUNTED}`;
const SQL={
 save:SAVED+' SELECT * FROM saved',
 claim:SAVED+`, seated AS (
 INSERT INTO pilehead_members(code,seat,display_name,token_hash,quick_account_id)
 SELECT code,$7::smallint,$8,$9,$10::uuid FROM saved
 ON CONFLICT(code,seat) DO UPDATE SET display_name=excluded.display_name,token_hash=excluded.token_hash,
  quick_account_id=excluded.quick_account_id,joined_at=now(),last_seen_at=now(),is_away=false
 RETURNING code
) SELECT saved.* FROM saved JOIN seated USING(code)`,
 // Totals for a round whose state was committed by the history archive statement.
 count:`INSERT INTO pileheads_table_daily AS d(day,metric,hits)
 SELECT (now() AT TIME ZONE 'UTC')::date,m,count(*) FROM unnest($1::text[]) AS m GROUP BY m ORDER BY m
 ON CONFLICT(day,metric) DO UPDATE SET hits=d.hits+excluded.hits`,
 mine:`SELECT r.code,r.capacity,r.revision,r.status,r.state,r.expires_at,m.seat AS smart_seat
 FROM pilehead_members m JOIN pilehead_rooms r ON r.code=m.code WHERE m.token_hash=$1`,
 candidate:`SELECT r.code,r.capacity,r.revision,r.status,r.state,r.expires_at FROM pilehead_rooms r
 WHERE r.code=pileheads_table_candidate($1::uuid,$2::text)`,
 open:'SELECT code,capacity,revision,status,state,expires_at FROM pileheads_open_table($1::text,$2::smallint,$3::jsonb,$4::smallint,$5::text,$6::text,$7::uuid,$8::text,$9::smallint,$10::boolean)',
 account:'SELECT account_id FROM pileheads_account_sessions WHERE token_hash=$1 AND expires_at>now()',
 // Real, recently seen people only. AI seats are never part of this number.
 people:`SELECT count(*)::integer AS people FROM pilehead_rooms r JOIN pilehead_members m ON m.code=r.code
 WHERE r.smart_open IS NOT NULL AND r.expires_at>now() AND m.last_seen_at>now()-interval '30 seconds'
 AND r.state->'smart'->'seats'->(m.seat::integer)->>'t'=left(m.token_hash,16)`
};
const list=names=>'{'+names.join(',')+'}';
module.exports={SQL,list};
