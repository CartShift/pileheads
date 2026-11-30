-- Apply only after growth-v4-qr-attribution, with explicit approval.
BEGIN;
CREATE TABLE IF NOT EXISTS pileheads_qr_campaigns(
 id uuid PRIMARY KEY,
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 100),
 source text NOT NULL CHECK(source IN ('retail_partner','creator_qr')),
 created_at timestamptz NOT NULL DEFAULT now(),
 archived_at timestamptz
);
ALTER TABLE pileheads_funnel_sessions ADD COLUMN IF NOT EXISTS qr_campaign_id uuid REFERENCES pileheads_qr_campaigns(id);
CREATE INDEX IF NOT EXISTS pileheads_funnel_qr_campaign_idx ON pileheads_funnel_sessions(qr_campaign_id,created_at) WHERE qr_campaign_id IS NOT NULL;
COMMIT;
-- Scoped growth role: SELECT, INSERT and UPDATE(archived_at) on campaign table.
-- No deletion or raw session exports. Set PILEHEAD_QR_PARTNER_SCHEMA_READY=1 after verifying migration and notice.
