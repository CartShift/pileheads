-- Explicit owner-approved migration only. No schema changes at runtime.
-- Expands the two closed arrival-channel CHECK constraints (growth-v7
-- waitlist source daily, growth-v8 aggregate daily) with the single new
-- category 'itch', so itch.io arrivals are reported distinctly instead of
-- falling into 'other'. No new tables, columns, environment flags or paid
-- services, and no raw UTM value, URL or referrer is ever stored.
--
-- Backwards compatible in both orders:
-- * Applied before the code deploy: the old code never emits 'itch', its
--   summary simply omits the new bucket, and all existing counts keep
--   working unchanged.
-- * Code deployed first: the API validates 'itch' and, while this
--   constraint expansion is still pending, counts those events as 'other'
--   (their historical bucket) instead of dropping them or failing signups.
-- Historical 'other' rows are preserved exactly as they are. They are
-- never reclassified or backfilled as itch: itch reporting starts at this
-- migration/deploy boundary.
--
-- The existing channel constraints are located by their definition rather
-- than by an assumed name, so this also works if production named them
-- differently from the growth-v7/v8 defaults. Only CHECK constraints whose
-- definition mentions both the channel column and 'referral_room' (the
-- channel allowlist) are replaced; metric, source and primary-key
-- constraints are untouched. Re-running this file is a no-op in effect:
-- it drops the expanded constraint and re-adds the identical one.
-- Apply after growth-v7 and growth-v8, verify on an isolated
-- database/branch first, and verify the production constraint definitions
-- before and after (see the verification queries at the end).
BEGIN;
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT c.conname, c.conrelid::regclass AS table_name
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid IN (
        'public.pileheads_aggregate_daily'::regclass,
        'public.pileheads_waitlist_source_daily'::regclass
      )
      AND pg_get_constraintdef(c.oid) ILIKE '%channel%'
      AND pg_get_constraintdef(c.oid) ILIKE '%referral_room%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', target.table_name, target.conname);
  END LOOP;
END $$;
ALTER TABLE public.pileheads_aggregate_daily
  ADD CONSTRAINT pileheads_aggregate_daily_channel_check
  CHECK (channel IN ('instagram','facebook','reddit','tiktok','youtube','itch','direct','referral_room','other'));
ALTER TABLE public.pileheads_waitlist_source_daily
  ADD CONSTRAINT pileheads_waitlist_source_daily_channel_check
  CHECK (channel IN ('instagram','facebook','reddit','tiktok','youtube','itch','direct','referral_room','other'));
COMMIT;

-- Verification (read-only; run before and after, expect 'itch' present
-- only after, and identical historical 'other' totals on both sides):
-- SELECT conrelid::regclass AS table_name, conname,
--        pg_get_constraintdef(oid) AS definition
-- FROM pg_constraint
-- WHERE contype = 'c'
--   AND conrelid IN ('public.pileheads_aggregate_daily'::regclass,
--                    'public.pileheads_waitlist_source_daily'::regclass)
--   AND pg_get_constraintdef(oid) ILIKE '%channel%';
-- SELECT channel, sum(hits) AS hits FROM pileheads_aggregate_daily
-- GROUP BY channel ORDER BY channel;
-- SELECT channel, sum(requests) AS requests
-- FROM pileheads_waitlist_source_daily GROUP BY channel ORDER BY channel;
