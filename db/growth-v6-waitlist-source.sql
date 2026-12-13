-- Explicit owner-approved migration only. No schema changes at runtime.
-- Optional aggregate measurement for the physical-deck waitlist: how many
-- accepted signup requests arrived from each fixed page category per day.
-- This table deliberately has no email column and no row-level events, so a
-- count can never be joined back to an address or reveal whether a given
-- address was new, pending, already confirmed or suppressed.
-- Apply this file first, verify it on an isolated database/branch, and only
-- then set PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY=1. Until that flag is set,
-- api/growth.js validates the source field and discards it.
CREATE TABLE IF NOT EXISTS pileheads_waitlist_source_daily (
  day date NOT NULL,
  source text NOT NULL CHECK (source IN ('home','shop','deck','unknown')),
  requests integer NOT NULL CHECK (requests >= 0),
  PRIMARY KEY (day, source)
);
-- The scoped growth role needs INSERT and UPDATE on this table (upsert) and
-- SELECT for the operator summary. It needs no DELETE for normal operation.
-- Run separately on the approved retention schedule, not on deploy.
-- Suggested retention: keep daily aggregates for at most 13 months.
-- DELETE FROM pileheads_waitlist_source_daily WHERE day < current_date - 396;
