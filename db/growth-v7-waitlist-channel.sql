-- Explicit owner-approved migration only. No schema changes at runtime.
-- Extends the aggregate waitlist counting table (growth-v6) with the
-- post-first-round placement and a closed-list aggregate arrival channel.
-- Still no email column and no row-level events: a count can never be
-- joined back to an address. Apply after growth-v6, verify on an isolated
-- database/branch, and only then set
-- PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY=1 (with
-- PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY=1). Until that flag is set,
-- api/growth.js validates source/channel and discards the channel, and
-- does not count post_round_first requests, so deploying first is safe.
ALTER TABLE pileheads_waitlist_source_daily
  DROP CONSTRAINT IF EXISTS pileheads_waitlist_source_daily_source_check;
ALTER TABLE pileheads_waitlist_source_daily
  ADD CONSTRAINT pileheads_waitlist_source_daily_source_check
  CHECK (source IN ('home','shop','deck','post_round_first','unknown'));
ALTER TABLE pileheads_waitlist_source_daily
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'direct'
  CHECK (channel IN ('instagram','facebook','reddit','tiktok','youtube','direct','referral_room','other'));
ALTER TABLE pileheads_waitlist_source_daily
  DROP CONSTRAINT IF EXISTS pileheads_waitlist_source_daily_pkey;
ALTER TABLE pileheads_waitlist_source_daily
  ADD PRIMARY KEY (day, source, channel);
-- Suggested retention stays at most 13 months (see growth-v6).
