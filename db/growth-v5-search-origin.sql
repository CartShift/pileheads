-- Explicit owner-approved migration after growth v2 funnel. No runtime DDL.
-- Preserve every legacy/QR source, medium, campaign and entry constraint.
ALTER TABLE pileheads_funnel_sessions ADD COLUMN IF NOT EXISTS organic_search boolean NOT NULL DEFAULT false;
-- Old/unclassified rows remain false; false is not evidence of direct traffic.
-- Existing expiry, deletion, and retention apply. No new identity or index.
