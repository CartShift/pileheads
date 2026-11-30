-- Owner-approved migration on the player database only. Never run on deploy.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN IF NOT EXISTS owner_redemption boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.pileheads_owner_codes (
 code_hash text PRIMARY KEY CHECK(code_hash ~ '^[0-9a-f]{64}$'),
 batch text NOT NULL CHECK(batch ~ '^[A-Za-z0-9_-]{1,48}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 claimed_by uuid REFERENCES public.pileheads_accounts(id) ON DELETE SET NULL,
 claimed_at timestamptz,
 revoked_at timestamptz,
 CHECK(claimed_by IS NULL OR claimed_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS pileheads_owner_codes_account_idx ON public.pileheads_owner_codes(claimed_by);
COMMIT;
-- Grant the scoped player runtime SELECT on this table and UPDATE only (claimed_by,claimed_at).
-- No runtime INSERT/DELETE or revocation; manufacturing and revocation are operator-only.
-- Both existing runtime roles require visibility of the product settings readiness query.
-- Account deletion clears the association but never makes a consumed code reusable.
