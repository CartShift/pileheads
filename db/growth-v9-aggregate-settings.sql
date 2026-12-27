-- Owner-approved migration, after growth-v3 and growth-v8. Default OFF.
-- The /growth admin control manages approval after the new code is deployed.
-- Legacy PILEHEAD_AGGREGATE_ANALYTICS_APPROVED and PILEHEAD_AGGREGATE_SCHEMA_READY
-- are ignored by the new code; no env changes are required.
-- No runtime DDL or broad product-settings writes.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pileheads_aggregate_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  approved boolean NOT NULL DEFAULT false
);
INSERT INTO public.pileheads_aggregate_settings(singleton) VALUES(true) ON CONFLICT(singleton) DO NOTHING;
GRANT SELECT ON public.pileheads_aggregate_settings TO pileheads_growth;
GRANT UPDATE (approved) ON public.pileheads_aggregate_settings TO pileheads_growth;
GRANT SELECT, INSERT, UPDATE ON public.pileheads_aggregate_daily TO pileheads_growth;
COMMIT;
