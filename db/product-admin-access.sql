-- Operator-owned administration allowlist. No write permission for app roles.
BEGIN;
ALTER TABLE public.pileheads_product_settings
 ADD COLUMN IF NOT EXISTS admin_email_hashes text[] NOT NULL DEFAULT '{}'::text[]
 CHECK(cardinality(admin_email_hashes)<=20 AND array_position(admin_email_hashes,NULL) IS NULL
 AND (cardinality(admin_email_hashes)=0 OR array_to_string(admin_email_hashes,',') ~ '^[0-9a-f]{64}(,[0-9a-f]{64})*$'));
COMMIT;
