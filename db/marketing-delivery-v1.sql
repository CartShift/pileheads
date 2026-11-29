-- Explicit isolated migration after marketing-preview-v1.sql and growth-v1.sql.
-- Delivery remains disabled until provider, privacy, retention and acceptance gates.
BEGIN;
CREATE TABLE IF NOT EXISTS pileheads_marketing_batches (
 campaign_revision uuid PRIMARY KEY REFERENCES pileheads_marketing_campaigns(id) ON DELETE CASCADE,
 notice_version text NOT NULL CHECK(notice_version ~ '^[a-zA-Z0-9._-]{1,40}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 recipient_count integer NOT NULL CHECK(recipient_count BETWEEN 1 AND 50)
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_revision uuid NOT NULL REFERENCES pileheads_marketing_batches(campaign_revision) ON DELETE CASCADE,
 email text NOT NULL REFERENCES pileheads_waitlist(email) ON DELETE CASCADE,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','accepted','unknown','rejected','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(),
 claimed_at timestamptz,
 finished_at timestamptz,
 provider_id text UNIQUE CHECK(provider_id IS NULL OR length(provider_id)<=128),
 prepared_at timestamptz,
 delivered_at timestamptz,
 UNIQUE(campaign_revision,email),
 CHECK(state<>'sending' OR claimed_at IS NOT NULL),
 CHECK((state IN ('accepted','unknown','rejected','cancelled'))=(finished_at IS NOT NULL)),
 CHECK(state<>'accepted' OR provider_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_delivery_queue ON pileheads_marketing_deliveries(created_at,id) WHERE state='queued';
CREATE INDEX IF NOT EXISTS pileheads_marketing_delivery_email ON pileheads_marketing_deliveries(email);
CREATE INDEX IF NOT EXISTS pileheads_marketing_delivery_claimed ON pileheads_marketing_deliveries(claimed_at) WHERE state='sending';
-- Minimal suppression records contain email and reason only; do not activate
-- before approving legitimate-interest basis, retention and rights handling.
CREATE TABLE IF NOT EXISTS pileheads_marketing_suppression (
 email text PRIMARY KEY CHECK(length(email)<=254),
 reason text NOT NULL CHECK(reason IN ('email.bounced','email.complained','email.suppressed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
-- Unsubscribe tokens remain valid after campaign and delivery cleanup.
CREATE TABLE IF NOT EXISTS pileheads_marketing_unsubscribe_tokens (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[a-f0-9]{64}
 email text PRIMARY KEY REFERENCES pileheads_waitlist(email) ON DELETE CASCADE,
 last_attempt timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_budgets (
 period text NOT NULL CHECK(period IN ('day','month')),
 starts_on date NOT NULL,
 attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 200),
 PRIMARY KEY(period,starts_on)
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_provider_events (
 event_id text PRIMARY KEY CHECK(length(event_id) BETWEEN 1 AND 128),
 kind text NOT NULL CHECK(kind IN ('email.delivered','email.bounced','email.complained','email.suppressed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_social_exports (
 campaign_revision uuid PRIMARY KEY REFERENCES pileheads_marketing_campaigns(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('creating','draft_created','unknown','rejected')),
 provider_id text UNIQUE CHECK(provider_id IS NULL OR length(provider_id)<=128),
 created_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 CHECK((state='creating')=(finished_at IS NULL)),
 CHECK(state<>'draft_created' OR provider_id IS NOT NULL)
);
COMMIT;
-- Scoped runtime grants only: SELECT/INSERT and required state column UPDATE.
-- DELETE on waitlist is already needed for rights handling. Cascades erase
-- linked deliveries/cooldowns. Do not grant unrelated account/game access.
-- Retention: define approved deletion of archived campaigns, provider event
-- IDs, budget rows and suppression records. Unsubscribe tokens survive campaign cleanup until subscription removal
-- or an approved alternative withdrawal path. No runtime DDL or automatic migration.
),
 email text NOT NULL REFERENCES pileheads_waitlist(email) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_unsubscribe_email ON pileheads_marketing_unsubscribe_tokens(email);
CREATE TABLE IF NOT EXISTS pileheads_marketing_cooldowns (
 email text PRIMARY KEY REFERENCES pileheads_waitlist(email) ON DELETE CASCADE,
 last_attempt timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_budgets (
 period text NOT NULL CHECK(period IN ('day','month')),
 starts_on date NOT NULL,
 attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 200),
 PRIMARY KEY(period,starts_on)
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_provider_events (
 event_id text PRIMARY KEY CHECK(length(event_id) BETWEEN 1 AND 128),
 kind text NOT NULL CHECK(kind IN ('email.delivered','email.bounced','email.complained','email.suppressed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pileheads_marketing_social_exports (
 campaign_revision uuid PRIMARY KEY REFERENCES pileheads_marketing_campaigns(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('creating','draft_created','unknown','rejected')),
 provider_id text UNIQUE CHECK(provider_id IS NULL OR length(provider_id)<=128),
 created_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 CHECK((state='creating')=(finished_at IS NULL)),
 CHECK(state<>'draft_created' OR provider_id IS NOT NULL)
);
COMMIT;
-- Scoped runtime grants only: SELECT/INSERT and required state column UPDATE.
-- DELETE on waitlist is already needed for rights handling. Cascades erase
-- linked deliveries/cooldowns. Do not grant unrelated account/game access.
-- Retention: define approved deletion of archived campaigns, provider event
-- IDs, budget rows and suppression records. Never purge unsubscribe hashes
-- while their messages can still be used to withdraw consent without providing
-- an alternative. No runtime DDL or automatic migration.
