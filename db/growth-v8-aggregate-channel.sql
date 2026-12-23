-- Explicit owner-approved migration only. No schema changes at runtime.
-- Adds a closed-list arrival channel to the aggregate daily counts
-- (growth-v3), so game starts/completions can be attributed to a channel
-- category (e.g. reddit) without storing any raw UTM value, URL,
-- referrer, room code, or row-level event. Existing rows predate channel
-- attribution and are labelled 'other'.
-- Apply after growth-v3, verify on an isolated database/branch, and only
-- then set PILEHEAD_AGGREGATE_CHANNEL_SCHEMA_READY=1. Until that flag is
-- set, api/growth.js validates the channel and discards it, so deploying
-- the code before this migration is safe. Set the flag immediately after
-- applying: once the primary key includes channel, the legacy insert path
-- no longer matches a unique index.
ALTER TABLE pileheads_aggregate_daily
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'other'
  CHECK (channel IN ('instagram','facebook','reddit','tiktok','youtube','direct','referral_room','other'));
ALTER TABLE pileheads_aggregate_daily
  DROP CONSTRAINT IF EXISTS pileheads_aggregate_daily_pkey;
ALTER TABLE pileheads_aggregate_daily
  ADD PRIMARY KEY (day, metric, channel);
-- Suggested retention stays 30 days (see growth-v3).
