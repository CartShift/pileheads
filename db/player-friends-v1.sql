-- Optional consented friend connections. Apply after accounts and product settings.
BEGIN;
CREATE TABLE public.pileheads_friend_invites (
 owner_id uuid PRIMARY KEY REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours'
);
CREATE TABLE public.pileheads_friendships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_a uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 account_b uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(account_a<account_b), UNIQUE(account_a,account_b)
);
CREATE INDEX pileheads_friendships_a_idx ON public.pileheads_friendships(account_a,id);
CREATE INDEX pileheads_friendships_b_idx ON public.pileheads_friendships(account_b,id);
ALTER TABLE public.pileheads_product_settings ADD COLUMN friends boolean NOT NULL DEFAULT false;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.pileheads_friend_invites TO pileheads_player_runtime_access;
GRANT SELECT,INSERT,DELETE ON public.pileheads_friendships TO pileheads_player_runtime_access;
COMMIT;
