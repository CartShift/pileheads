-- Explicit owner-approved migration only. No schema changes at runtime.
-- Production verification on 2026-12-27 found the aggregate metric CHECK
-- constraint still on an intermediate 23-metric allowlist: game starts,
-- completions and play views count, but 38 current funnel metrics
-- (result_shared, game_abandoned_*, and most capture request/failure/
-- dismissed stages) are rejected by the database, so those aggregate
-- events, including itch-channel capture outcomes, are silently lost.
-- growth-v11 defined the current 60-metric list but was never applied to
-- production, and applying it as-is would also drop the one legacy metric
-- production still allows, capture_post_round_first_submitted.
--
-- This migration therefore expands the metric allowlist to the union:
-- every current metric from apps/web/lib/aggregate-metrics.cjs plus the
-- legacy capture_post_round_first_submitted. It only widens what may be
-- counted; no rows are updated, deleted, reclassified or backfilled, and
-- historical counts (including the 'other' channel) are preserved exactly.
-- The existing metric constraint is located by definition, not by an
-- assumed name. Re-running this file is a no-op in effect.
-- Apply after growth-v12, verify on an isolated database/branch first,
-- and verify the production constraint definition and channel totals
-- before and after.
BEGIN;
DO $$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT c.conname, c.conrelid::regclass AS table_name
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid = 'public.pileheads_aggregate_daily'::regclass
      AND pg_get_constraintdef(c.oid) ILIKE '%metric%'
      AND pg_get_constraintdef(c.oid) ILIKE '%home_view%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', target.table_name, target.conname);
  END LOOP;
END $$;
ALTER TABLE public.pileheads_aggregate_daily
  ADD CONSTRAINT pileheads_aggregate_daily_metric_check
  CHECK (metric IN ('home_view','deck_view','rules_view','game_started','game_completed','play_view','game_first_started','game_first_completed','rematch_started','invite_shared','room_joined','result_shared','join_error','game_abandoned_setup','game_abandoned_play_under_2m','game_abandoned_play_2_5m','game_abandoned_play_5_10m','game_abandoned_play_over_10m','game_abandoned_play_unknown','game_page_exit','capture_home_button_shown','capture_home_form_shown','capture_home_request_accepted','capture_home_failed_validation','capture_home_failed_rate_limit','capture_home_failed_unavailable','capture_home_failed_network','capture_home_dismissed','capture_shop_button_shown','capture_shop_form_shown','capture_shop_request_accepted','capture_shop_failed_validation','capture_shop_failed_rate_limit','capture_shop_failed_unavailable','capture_shop_failed_network','capture_shop_dismissed','capture_deck_button_shown','capture_deck_form_shown','capture_deck_request_accepted','capture_deck_failed_validation','capture_deck_failed_rate_limit','capture_deck_failed_unavailable','capture_deck_failed_network','capture_deck_dismissed','capture_post_round_first_button_shown','capture_post_round_first_form_shown','capture_post_round_first_request_accepted','capture_post_round_first_failed_validation','capture_post_round_first_failed_rate_limit','capture_post_round_first_failed_unavailable','capture_post_round_first_failed_network','capture_post_round_first_dismissed','capture_unknown_button_shown','capture_unknown_form_shown','capture_unknown_request_accepted','capture_unknown_failed_validation','capture_unknown_failed_rate_limit','capture_unknown_failed_unavailable','capture_unknown_failed_network','capture_unknown_dismissed','capture_post_round_first_submitted'));
COMMIT;

-- Verification (read-only; run before and after, expect the 61-metric
-- union only after, and identical channel totals on both sides):
-- SELECT conname, convalidated, pg_get_constraintdef(oid) AS definition
-- FROM pg_constraint
-- WHERE conrelid = 'public.pileheads_aggregate_daily'::regclass
--   AND contype = 'c';
-- SELECT channel, sum(hits) AS hits FROM pileheads_aggregate_daily
-- GROUP BY channel ORDER BY channel;
