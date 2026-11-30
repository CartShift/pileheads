-- Private clubs pilot. Apply after accounts, product settings and matchmaking blocks.
-- No public discoverability or game/score linkage. No automatic migration.
BEGIN;
CREATE TABLE public.pileheads_clubs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 32 AND name=btrim(name) AND name !~ '[[:cntrl:]<>]'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pileheads_clubs_owner_idx ON public.pileheads_clubs(owner_id);
CREATE TABLE public.pileheads_club_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES public.pileheads_clubs(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 UNIQUE(club_id,account_id)
);
CREATE INDEX pileheads_club_members_account_idx ON public.pileheads_club_members(account_id);
CREATE TABLE public.pileheads_club_invites (
 club_id uuid PRIMARY KEY REFERENCES public.pileheads_clubs(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz NOT NULL
);
CREATE TABLE public.pileheads_club_quota (
 account_id uuid PRIMARY KEY REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 day date NOT NULL, hits integer NOT NULL CHECK(hits BETWEEN 1 AND 30)
);
ALTER TABLE public.pileheads_product_settings ADD COLUMN clubs boolean NOT NULL DEFAULT false;
-- Only authenticated account sessions; no direct runtime grants to club tables.
-- A single short transaction lock serializes bounded pilot mutations, not game moves.
CREATE FUNCTION public.pileheads_club_action(p_session text,p_action text,p_id uuid,p_value text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; target uuid; club_owner uuid; v jsonb; current_day date; quota integer;
BEGIN
 SELECT a.id INTO actor FROM public.pileheads_account_sessions s JOIN public.pileheads_accounts a ON a.id=s.account_id
 WHERE s.token_hash=p_session AND s.expires_at>now() FOR KEY SHARE OF a;
 IF actor IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='club-list' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'owner',c.owner_id=actor,'members',1+(SELECT count(*) FROM public.pileheads_club_members m WHERE m.club_id=c.id)) ORDER BY c.created_at,c.id),'[]'::jsonb)
  INTO v FROM public.pileheads_clubs c WHERE c.owner_id=actor OR EXISTS(SELECT 1 FROM public.pileheads_club_members m WHERE m.club_id=c.id AND m.account_id=actor);
  RETURN jsonb_build_object('ok',true,'clubs',v);
 END IF;
 IF p_action NOT IN ('club-create','club-invite','club-revoke','club-join','club-leave','club-delete','club-roster','club-remove') THEN RETURN '{"ok":false}'::jsonb; END IF;
 PERFORM pg_advisory_xact_lock(168428631,1);
 IF p_action IN ('club-create','club-invite','club-join') THEN
  current_day:=(now() AT TIME ZONE 'UTC')::date;
  INSERT INTO public.pileheads_club_quota(account_id,day,hits) VALUES(actor,current_day,1)
  ON CONFLICT(account_id) DO UPDATE SET day=EXCLUDED.day,hits=CASE WHEN pileheads_club_quota.day=EXCLUDED.day THEN pileheads_club_quota.hits+1 ELSE 1 END
  WHERE pileheads_club_quota.day<>EXCLUDED.day OR pileheads_club_quota.hits<30 RETURNING hits INTO quota;
  IF quota IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 END IF;
 IF p_action IN ('club-create','club-join') AND
  (SELECT count(*) FROM public.pileheads_clubs WHERE owner_id=actor)+(SELECT count(*) FROM public.pileheads_club_members WHERE account_id=actor)>=5 THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='club-create' THEN
  IF p_value IS NULL OR char_length(p_value) NOT BETWEEN 1 AND 32 OR p_value<>btrim(p_value) OR p_value ~ '[[:cntrl:]<>]' OR (SELECT count(*) FROM public.pileheads_clubs WHERE owner_id=actor)>=3 THEN RETURN '{"ok":false}'::jsonb; END IF;
  INSERT INTO public.pileheads_clubs(owner_id,name) VALUES(actor,p_value) RETURNING id INTO target;
  RETURN jsonb_build_object('ok',true,'id',target);
 END IF;
 IF p_action='club-join' THEN
  IF p_value IS NULL OR p_value !~ '^[0-9a-f]{64}$' THEN RETURN '{"ok":false}'::jsonb; END IF;
  SELECT c.id,c.owner_id INTO target,club_owner FROM public.pileheads_club_invites i JOIN public.pileheads_clubs c ON c.id=i.club_id WHERE i.token_hash=p_value AND i.expires_at>now();
  IF target IS NULL OR club_owner=actor OR EXISTS(SELECT 1 FROM public.pileheads_club_members WHERE club_id=target AND account_id=actor) OR (SELECT count(*) FROM public.pileheads_club_members WHERE club_id=target)>=19 THEN RETURN '{"ok":false}'::jsonb; END IF;
  -- Existing reciprocal blocks prevent joining; no new public pairing or direct messaging.
  IF EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE
    (b.account_id=actor AND (b.blocked_account_id=club_owner OR EXISTS(SELECT 1 FROM public.pileheads_club_members m WHERE m.club_id=target AND m.account_id=b.blocked_account_id))) OR
    (b.blocked_account_id=actor AND (b.account_id=club_owner OR EXISTS(SELECT 1 FROM public.pileheads_club_members m WHERE m.club_id=target AND m.account_id=b.account_id)))) THEN RETURN '{"ok":false}'::jsonb; END IF;
  INSERT INTO public.pileheads_club_members(club_id,account_id) VALUES(target,actor);
  DELETE FROM public.pileheads_club_invites WHERE club_id=target;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 IF p_action='club-leave' THEN
  DELETE FROM public.pileheads_club_members WHERE club_id=p_id AND account_id=actor;
  RETURN jsonb_build_object('ok',FOUND);
 END IF;
 SELECT owner_id INTO club_owner FROM public.pileheads_clubs WHERE id=p_id;
 IF club_owner IS DISTINCT FROM actor THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='club-invite' THEN
  IF p_value IS NULL OR p_value !~ '^[0-9a-f]{64}$' THEN RETURN '{"ok":false}'::jsonb; END IF;
  INSERT INTO public.pileheads_club_invites(club_id,token_hash,expires_at) VALUES(p_id,p_value,now()+interval '24 hours')
  ON CONFLICT(club_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at;
  RETURN '{"ok":true}'::jsonb;
 ELSIF p_action='club-revoke' THEN
  DELETE FROM public.pileheads_club_invites WHERE club_id=p_id; RETURN '{"ok":true}'::jsonb;
 ELSIF p_action='club-delete' THEN
  DELETE FROM public.pileheads_clubs WHERE id=p_id; RETURN jsonb_build_object('ok',FOUND);
 ELSIF p_action='club-roster' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',a.display_name) ORDER BY m.id),'[]'::jsonb) INTO v
  FROM public.pileheads_club_members m JOIN public.pileheads_accounts a ON a.id=m.account_id WHERE m.club_id=p_id;
  RETURN jsonb_build_object('ok',true,'members',v);
 ELSIF p_action='club-remove' THEN
  DELETE FROM public.pileheads_club_members WHERE club_id=p_id AND id=p_value::uuid;
  RETURN jsonb_build_object('ok',FOUND);
 END IF;
 RETURN '{"ok":false}'::jsonb;
END $$;
REVOKE ALL ON FUNCTION public.pileheads_club_action(text,text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_club_action(text,text,uuid,text) TO pileheads_player_runtime_access;
COMMIT;
