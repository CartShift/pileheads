-- Owner-approved migration on the shared player/room database. Never run on deploy.
-- Apply after player-accounts-v1.sql, product-runtime-settings.sql and
-- room-access-roles.sql. Adds two nullable columns, one totals table, two
-- functions and one default-OFF switch. No existing row is changed or backfilled.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.pileheads_product_settings ADD COLUMN IF NOT EXISTS smart_tables boolean NOT NULL DEFAULT false;
-- NULL: not a Quick Play table, or closed. 0: running and full. 1..n: AI seats a person may take.
ALTER TABLE public.pilehead_rooms ADD COLUMN IF NOT EXISTS smart_open smallint;
CREATE INDEX IF NOT EXISTS pilehead_rooms_smart_open ON public.pilehead_rooms(smart_open) WHERE smart_open IS NOT NULL;
-- Used only to keep people who blocked each other apart. Cleared with the account.
ALTER TABLE public.pilehead_members ADD COLUMN IF NOT EXISTS quick_account_id uuid REFERENCES public.pileheads_accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS pilehead_members_quick_account ON public.pilehead_members(quick_account_id) WHERE quick_account_id IS NOT NULL;
-- Daily totals from the server's own commits. No room, account, device or time of day.
CREATE TABLE IF NOT EXISTS public.pileheads_table_daily (
 day date NOT NULL,
 metric text NOT NULL CHECK(metric IN ('tables_opened','seats_opened','seats_joined','rounds_human','rounds_mixed','rounds_solo','seat_rounds_human','seat_rounds_ai','matches_finished','rematches','covers','returns','leaves')),
 hits bigint NOT NULL CHECK(hits>=0),
 PRIMARY KEY(day,metric)
);

-- The best table for one more person: a live person is there and an AI seat is free.
-- Tables closest to all-human come first.
CREATE OR REPLACE FUNCTION public.pileheads_table_candidate(p_account uuid,p_avoid text) RETURNS varchar
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,public AS $$
DECLARE found_code varchar; item record; blocked boolean;
BEGIN
 FOR item IN SELECT r.code FROM public.pilehead_rooms r
  WHERE r.smart_open>0 AND r.expires_at>now()+interval '30 minutes' AND r.code IS DISTINCT FROM p_avoid
   AND EXISTS(SELECT 1 FROM public.pilehead_members m WHERE m.code=r.code AND m.last_seen_at>now()-interval '25 seconds'
    AND r.state->'smart'->'seats'->(m.seat::integer)->>'t'=left(m.token_hash,16)
    AND r.state->'smart'->'seats'->(m.seat::integer)->>'auto' IS NULL)
  ORDER BY r.smart_open,r.updated_at DESC LIMIT 20
 LOOP
  IF p_account IS NOT NULL AND to_regclass('public.pileheads_match_blocks') IS NOT NULL THEN
   EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.pilehead_members m JOIN public.pileheads_match_blocks b
     ON (b.account_id=$1 AND b.blocked_account_id=m.quick_account_id) OR (b.account_id=m.quick_account_id AND b.blocked_account_id=$1)
     WHERE m.code=$2)' INTO blocked USING p_account,item.code;
   CONTINUE WHEN blocked;
  END IF;
  found_code:=item.code; EXIT;
 END LOOP;
 RETURN found_code;
END $$;

-- Two people arriving in the same instant must meet, not open two tables. The
-- transaction lock orders arrivals; each statement below sees the previous
-- arrival's committed table. Returns no row when the caller should claim instead.
CREATE OR REPLACE FUNCTION public.pileheads_open_table(p_code text,p_capacity smallint,p_state jsonb,p_seat smallint,p_name text,p_token text,p_account uuid,p_avoid text,p_open smallint,p_force boolean)
RETURNS SETOF public.pilehead_rooms
LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('pileheads_open_table'));
 IF NOT p_force AND public.pileheads_table_candidate(p_account,p_avoid) IS NOT NULL THEN RETURN; END IF;
 INSERT INTO public.pilehead_rooms(code,capacity,status,state,smart_open) VALUES(p_code,p_capacity,'lobby',p_state,p_open);
 INSERT INTO public.pilehead_members(code,seat,display_name,token_hash,quick_account_id) VALUES(p_code,p_seat,p_name,p_token,p_account);
 INSERT INTO public.pileheads_table_daily AS d(day,metric,hits)
  VALUES((now() AT TIME ZONE 'UTC')::date,'seats_opened',1),((now() AT TIME ZONE 'UTC')::date,'tables_opened',1)
  ON CONFLICT(day,metric) DO UPDATE SET hits=d.hits+excluded.hits;
 RETURN QUERY SELECT * FROM public.pilehead_rooms r WHERE r.code=p_code;
END $$;
REVOKE ALL ON FUNCTION public.pileheads_table_candidate(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pileheads_open_table(text,smallint,jsonb,smallint,text,text,uuid,text,smallint,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_table_candidate(uuid,text) TO pileheads_runtime_access;
GRANT EXECUTE ON FUNCTION public.pileheads_open_table(text,smallint,jsonb,smallint,text,text,uuid,text,smallint,boolean) TO pileheads_runtime_access;
GRANT SELECT,INSERT,UPDATE ON public.pileheads_table_daily TO pileheads_runtime_access;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='pileheads_growth') THEN GRANT SELECT ON public.pileheads_table_daily TO pileheads_growth; END IF;
END $$;
COMMIT;
-- Activate, after the acceptance steps in docs/SMART-TABLES.md:
--   UPDATE public.pileheads_product_settings SET smart_tables=true WHERE singleton;
-- Off switch (running tables finish, no new seats):
--   UPDATE public.pileheads_product_settings SET smart_tables=false WHERE singleton;
