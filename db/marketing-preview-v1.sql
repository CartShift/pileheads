-- Candidate design: explicit isolated migration only; not wired to runtime.
-- No recipient data, no actual delivery job, no provider connection.
-- One bounded aggregate dry-run job per immutable campaign revision.
CREATE TABLE IF NOT EXISTS pileheads_marketing_preview_jobs (
  id uuid PRIMARY KEY,
  campaign_revision uuid NOT NULL UNIQUE,
  workflow text NOT NULL CHECK (workflow = 'deck_update'),
  notice_version text NOT NULL CHECK (notice_version ~ '^[a-zA-Z0-9._-]{1,40}$'),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','leased','completed','dead','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  due_at timestamptz NOT NULL DEFAULT now(),
  lease_id uuid,
  lease_expires_at timestamptz,
  candidate_count bigint CHECK (candidate_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  CHECK ((state = 'leased') = (lease_id IS NOT NULL AND lease_expires_at IS NOT NULL)),
  CHECK (state = 'leased' OR (lease_id IS NULL AND lease_expires_at IS NULL)),
  CHECK ((state = 'completed') = (candidate_count IS NOT NULL)),
  CHECK ((state IN ('completed','dead','cancelled')) = (finished_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS pileheads_marketing_preview_due
  ON pileheads_marketing_preview_jobs(due_at,id) WHERE state='queued';
CREATE INDEX IF NOT EXISTS pileheads_marketing_preview_lease
  ON pileheads_marketing_preview_jobs(lease_expires_at,id) WHERE state='leased';
-- Future worker: claim due jobs with FOR UPDATE SKIP LOCKED, atomically assign
-- lease_id and increment attempts. Complete only on matching unexpired lease.
-- Reclaim expired leases within bounded attempts; never dispatch mail from this queue.
-- Explicit cleanup after approved retention, e.g. completed jobs older than 30 days.
