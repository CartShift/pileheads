-- Explicit owner-approved migration after growth-v2-funnel.sql.
-- Existing constraints from v2 use PostgreSQL's deterministic column-check names.
BEGIN;
ALTER TABLE pileheads_funnel_sessions
 DROP CONSTRAINT IF EXISTS pileheads_funnel_sessions_source_check,
 DROP CONSTRAINT IF EXISTS pileheads_funnel_sessions_medium_check,
 DROP CONSTRAINT IF EXISTS pileheads_funnel_sessions_campaign_check;
ALTER TABLE pileheads_funnel_sessions
 ADD CONSTRAINT pileheads_funnel_sessions_source_check CHECK(source IN ('instagram','tiktok','youtube','community','creator','player_share','packaging_qr','community_card','retail_partner','creator_qr')),
 ADD CONSTRAINT pileheads_funnel_sessions_medium_check CHECK(medium IN ('organic_social','community','creator','referral','qr')),
 ADD CONSTRAINT pileheads_funnel_sessions_campaign_check CHECK(campaign IN ('launch','playtest','round_result','physical_launch')),
 ADD CONSTRAINT pileheads_funnel_sessions_qr_tuple_check CHECK(
 (COALESCE(source IN ('packaging_qr','community_card','retail_partner','creator_qr'),false)
 AND medium IS NOT DISTINCT FROM 'qr' AND campaign IS NOT DISTINCT FROM 'physical_launch')
 OR (NOT COALESCE(source IN ('packaging_qr','community_card','retail_partner','creator_qr'),false)
 AND medium IS DISTINCT FROM 'qr' AND campaign IS DISTINCT FROM 'physical_launch'));
COMMIT;
-- Set PILEHEAD_QR_FUNNEL_SCHEMA_READY=1 after verifying migration and consent notice.
-- Without the flag, new QR funnel sessions use legacy community/creator tags.
