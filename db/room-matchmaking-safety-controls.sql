-- Apply after room-matchmaking-moderation.sql AND product-runtime-settings.sql.
-- Existing blocks get opaque IDs; no production activation or data collection.
BEGIN;
ALTER TABLE public.pileheads_match_blocks ADD COLUMN block_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE;
ALTER TABLE public.pileheads_match_blocks ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX pileheads_match_blocks_owner_id_idx ON public.pileheads_match_blocks(account_id,block_id);
ALTER TABLE public.pileheads_product_settings ADD COLUMN moderation boolean NOT NULL DEFAULT false;
GRANT DELETE ON public.pileheads_match_blocks TO pileheads_runtime_access;
COMMIT;
