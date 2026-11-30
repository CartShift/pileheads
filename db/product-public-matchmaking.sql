-- Apply after room-matchmaking-safety-controls.sql. Existing pilot unchanged.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN IF NOT EXISTS public_quick_play boolean NOT NULL DEFAULT false;
ALTER TABLE public.pileheads_product_settings ADD CONSTRAINT pileheads_public_quick_play_requires_safety CHECK (NOT public_quick_play OR (accounts AND privacy_reviewed AND moderation));
COMMIT;
