-- Apply with an explicitly approved migration, using the existing scoped growth role.
BEGIN;
CREATE TABLE IF NOT EXISTS pileheads_aggregate_daily (
  day date NOT NULL,
  metric text NOT NULL CHECK(metric IN ('home_view','deck_view','rules_view','game_started','game_completed')),
  hits integer NOT NULL CHECK(hits BETWEEN 0 AND 100000),
  PRIMARY KEY(day,metric)
);
COMMIT;
-- Run via the existing approved maintenance process; no runtime DDL:
-- DELETE FROM pileheads_aggregate_daily WHERE day < (now() AT TIME ZONE 'UTC')::date - 29;
