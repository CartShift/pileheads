-- Owner-approved migration on the shared player/room database. Never run on deploy.
-- Apply after player-accounts-v1.sql and product-runtime-settings.sql. Adds one
-- table and one default-OFF switch; no existing row is changed or backfilled.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN IF NOT EXISTS player_cards boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.pileheads_player_cards (
 account_id uuid PRIMARY KEY REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 rounds integer NOT NULL CHECK(rounds BETWEEN 0 AND 100000),
 firsts integer NOT NULL CHECK(firsts BETWEEN 0 AND rounds),
 stamps smallint NOT NULL CHECK(stamps BETWEEN 0 AND 9),
 trophies text[] NOT NULL CHECK(trophies<@ARRAY['first-out','snap','slam','burn','counter','clean-win']::text[] AND cardinality(trophies)<=6),
 portrait text CHECK(portrait IN ('ten','three','cool','explorer')),
 title text CHECK(title IN ('rookie','first-out','snap','slam','burn','counter','clean-win','student','tactician','master')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
-- Deletion happens only through the account cascade.
GRANT SELECT,INSERT,UPDATE ON public.pileheads_player_cards TO pileheads_player_runtime_access;
COMMIT;
-- Activation, after the updated privacy notice is live:
--   UPDATE public.pileheads_product_settings SET player_cards=true WHERE singleton;
