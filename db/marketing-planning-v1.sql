-- Isolated operator planning only. No person/contact addresses, no outreach
-- automation, no experiment assignment, and no new player-side tracking.
BEGIN;
CREATE TABLE IF NOT EXISTS pileheads_marketing_experiments (
 id uuid PRIMARY KEY,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
 hypothesis text NOT NULL CHECK(length(hypothesis) BETWEEN 1 AND 500),
 metric text NOT NULL CHECK(metric IN ('start_rate','completion_rate','invite_join_rate')),
 source_a text NOT NULL CHECK(source_a IN ('instagram','tiktok','youtube','community','creator','player_share')),
 source_b text NOT NULL CHECK(source_b IN ('instagram','tiktok','youtube','community','creator','player_share')),
 starts_on date NOT NULL,
 ends_on date NOT NULL CHECK(ends_on>starts_on AND ends_on<=starts_on+30),
 state text NOT NULL DEFAULT 'planned' CHECK(state IN ('planned','running','closed','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(source_a<>source_b)
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_experiments_recent ON pileheads_marketing_experiments(created_at DESC,id);
CREATE TABLE IF NOT EXISTS pileheads_marketing_partners (
 id uuid PRIMARY KEY,
 brand text NOT NULL CHECK(length(brand) BETWEEN 1 AND 100),
 channel text NOT NULL CHECK(channel IN ('instagram','tiktok','youtube','community','retail','other')),
 stage text NOT NULL DEFAULT 'research' CHECK(stage IN ('research','reviewed','conversation','pilot','active','closed')),
 next_action text NOT NULL CHECK(length(next_action)<=300),
 updated_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_partners_recent ON pileheads_marketing_partners(updated_at DESC,id);
COMMIT;
-- Use scoped SELECT/INSERT and state/next_action/updated_at column UPDATE grants.
-- Store organization/brand labels only, not individuals, contact details or
-- confidential conversations. No automated contact enrichment or sending.
