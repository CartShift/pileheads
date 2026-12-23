-- Explicit owner-approved migration only. No schema changes at runtime.
-- Adds a closed-list arrival channel to the aggregate daily counts
-- (growth-v3), so game starts/completions can be attributed to a channel
-- category (e.g. reddit) without storing any raw UTM value, URL,
-- referrer, room code, or row-level event. Existing rows predate channel
-- attribution and are labelled 'other'.
-- Apply after growth-v3 and verify on an isolated database/branch first.
-- No flag and no redeploy afterwards: api/growth.js detects this schema
-- automatically (channel column + unique (day,metric,channel)), caches the
-- probe briefly, and switches counting and the /growth breakdown by
-- itself. Before the migration the validated channel is discarded and the
-- legacy bucket is counted, so deploying the code first is safe.
ALTER TABLE pileheads_aggregate_daily
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'other'
  CHECK (channel IN ('instagram','facebook','reddit','tiktok','youtube','direct','referral_room','other'));
ALTER TABLE pileheads_aggregate_daily
  DROP CONSTRAINT IF EXISTS pileheads_aggregate_daily_pkey;
ALTER TABLE pileheads_aggregate_daily
  ADD PRIMARY KEY (day, metric, channel);
-- Suggested retention stays 30 days (see growth-v3).
