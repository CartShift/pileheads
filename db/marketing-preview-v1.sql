-- Explicit isolated migration; no runtime DDL or recipient addresses.
-- All campaigns are immutable revisions. Editing requires a fresh draft.
CREATE TABLE IF NOT EXISTS pileheads_marketing_campaigns (
  id uuid PRIMARY KEY,
  workflow text NOT NULL CHECK (workflow IN ('deck_update','social_post')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 1600),
  source text NOT NULL CHECK (source IN ('instagram','tiktok','youtube','community','creator','player_share','deck_updates')),
  medium text NOT NULL CHECK (medium IN ('organic_social','community','creator','referral','email')),
  campaign text NOT NULL CHECK (campaign IN ('launch','playtest','round_result','deck_update')),
  creative_fingerprint text CHECK(creative_fingerprint IS NULL OR creative_fingerprint ~ '^[a-f0-9]{64}$'),
  scheduled_for timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','approved','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  CHECK (state <> 'approved' OR approved_at IS NOT NULL),
  CHECK (state <> 'draft' OR approved_at IS NULL),
  CHECK (workflow='social_post' OR creative_fingerprint IS NULL),
  CHECK ((workflow='deck_update' AND source='deck_updates' AND medium='email' AND campaign='deck_update') OR (workflow='social_post' AND source<>'deck_updates' AND medium<>'email' AND campaign<>'deck_update'))
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_campaign_recent ON pileheads_marketing_campaigns(created_at DESC,id);
-- The preview worker performs one atomic SQL transaction per batch. It cannot
-- dispatch email or social posts; a failed statement rolls back all claims.
CREATE TABLE IF NOT EXISTS pileheads_marketing_preview_jobs (
  id uuid PRIMARY KEY,
  campaign_revision uuid NOT NULL UNIQUE REFERENCES pileheads_marketing_campaigns(id) ON DELETE CASCADE,
  workflow text NOT NULL CHECK (workflow = 'deck_update'),
  notice_version text NOT NULL CHECK (notice_version ~ '^[a-zA-Z0-9._-]{1,40}$'),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','completed','cancelled')),
  due_at timestamptz NOT NULL DEFAULT now(),
  candidate_count bigint CHECK (candidate_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  CHECK ((state = 'completed') = (candidate_count IS NOT NULL)),
  CHECK ((state IN ('completed','cancelled')) = (finished_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_preview_due ON pileheads_marketing_preview_jobs(due_at,id) WHERE state='queued';
-- Grant only SELECT/INSERT and state/approval column UPDATE permissions on
-- campaigns, SELECT/INSERT and result/state column UPDATE on jobs. Do not grant
-- runtime DELETE or DDL. Keep existing waitlist/funnel grants separately scoped.
-- Operator retention: delete archived campaigns and associated jobs after
-- approved retention period. No migration or retention operation on deploy.
