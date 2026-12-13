-- Friendships with explicitly disclosed automatic rivalry records.
-- Apply after v2. Legacy connections and codes are never auto-upgraded.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN friendship_rivalries boolean NOT NULL DEFAULT false;
ALTER TABLE public.pileheads_product_settings ADD CHECK(NOT friendship_rivalries OR (rivalry_extended AND rivalries AND friends AND private_history AND privacy_reviewed));
ALTER TABLE public.pileheads_friendships ADD COLUMN stats_since timestamptz;
CREATE TABLE public.pileheads_friend_stats_invites (
 owner_id uuid PRIMARY KEY REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz NOT NULL
);
-- No new durable identity on guest seats. Bound seats expire with the room.
ALTER TABLE public.pilehead_members ADD COLUMN rivalry_account_id uuid REFERENCES public.pileheads_accounts(id) ON DELETE SET NULL,
 ADD COLUMN rivalry_room_instance_id uuid, ADD COLUMN rivalry_bound_at timestamptz;
CREATE INDEX pileheads_rivalry_room_seats_idx ON public.pilehead_members(rivalry_room_instance_id,rivalry_account_id) WHERE rivalry_account_id IS NOT NULL;
CREATE FUNCTION public.pileheads_friend_stats_action(p_session text,p_action text,p_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; owner uuid; fid uuid; accepted_at timestamptz; expiry timestamptz;
BEGIN
 SELECT account_id INTO actor FROM public.pileheads_account_sessions WHERE token_hash=p_session AND expires_at>now();
 IF actor IS NULL OR p_action IS NULL OR p_action NOT IN ('invite','accept','revoke') THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='revoke' THEN
  DELETE FROM public.pileheads_friend_stats_invites WHERE owner_id=actor;
  DELETE FROM public.pileheads_friend_invites WHERE owner_id=actor;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND friendship_rivalries AND rivalry_extended AND rivalries AND friends AND private_history AND privacy_reviewed)
 OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='invite' THEN
  DELETE FROM public.pileheads_friend_invites WHERE owner_id=actor;
  INSERT INTO public.pileheads_friend_stats_invites(owner_id,token_hash,expires_at) VALUES(actor,p_hash,now()+interval '24 hours')
  ON CONFLICT(owner_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at RETURNING expires_at INTO expiry;
  RETURN jsonb_build_object('ok',true,'expiresAt',expiry);
 END IF;
 -- Lock one-use invite; no account IDs or code hashes returned.
 SELECT i.owner_id INTO owner FROM public.pileheads_friend_stats_invites i WHERE i.token_hash=p_hash AND i.expires_at>now() AND i.owner_id<>actor FOR UPDATE;
 IF owner IS NULL OR EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=actor AND x.blocked_account_id=owner) OR (x.account_id=owner AND x.blocked_account_id=actor)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 accepted_at=clock_timestamp();
 INSERT INTO public.pileheads_friendships(account_a,account_b,stats_since) VALUES(least(actor,owner),greatest(actor,owner),accepted_at)
 ON CONFLICT(account_a,account_b) DO UPDATE SET stats_since=EXCLUDED.stats_since RETURNING id INTO fid;
 INSERT INTO public.pileheads_rivalry_consents(friendship_id,a_since,b_since) VALUES(fid,accepted_at,accepted_at)
 ON CONFLICT(friendship_id) DO UPDATE SET a_since=coalesce(pileheads_rivalry_consents.a_since,EXCLUDED.a_since),b_since=coalesce(pileheads_rivalry_consents.b_since,EXCLUDED.b_since);
 INSERT INTO public.pileheads_rivalry_extended_consent(friendship_id,a_since,b_since) VALUES(fid,accepted_at,accepted_at)
 ON CONFLICT(friendship_id) DO UPDATE SET a_since=coalesce(pileheads_rivalry_extended_consent.a_since,EXCLUDED.a_since),b_since=coalesce(pileheads_rivalry_extended_consent.b_since,EXCLUDED.b_since);
 DELETE FROM public.pileheads_friend_stats_invites WHERE owner_id=owner;
 RETURN '{"ok":true}'::jsonb;
END $$;
CREATE FUNCTION public.pileheads_friend_stats_account(p_session text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT s.account_id FROM public.pileheads_account_sessions s
 WHERE s.token_hash=p_session AND s.expires_at>now()
 AND EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND friendship_rivalries AND rivalry_extended AND rivalries AND friends AND private_history AND privacy_reviewed)
 AND EXISTS(SELECT 1 FROM public.pileheads_friendships f JOIN public.pileheads_rivalry_extended_consent c ON c.friendship_id=f.id
 WHERE s.account_id IN(f.account_a,f.account_b) AND f.stats_since IS NOT NULL AND c.a_since IS NOT NULL AND c.b_since IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=f.account_a AND b.blocked_account_id=f.account_b) OR (b.account_id=f.account_b AND b.blocked_account_id=f.account_a)))
$$;
CREATE FUNCTION public.pileheads_capture_friendship_round() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NEW.human_count<>NEW.player_count OR NEW.rules_version<>'pilehead-1.8.0' OR NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND friendship_rivalries AND rivalry_extended AND rivalries AND friends AND private_history AND privacy_reviewed) THEN RETURN NEW; END IF;
 WITH eligible AS MATERIALIZED (
 SELECT f.id,NEW.placements[p.seat+1]<NEW.placements[q.seat+1] AS a_higher
 FROM public.pilehead_members p JOIN public.pilehead_members q ON p.code=q.code AND p.rivalry_room_instance_id=q.rivalry_room_instance_id AND p.rivalry_account_id<q.rivalry_account_id
 JOIN public.pileheads_friendships f ON f.account_a=p.rivalry_account_id AND f.account_b=q.rivalry_account_id
 JOIN public.pileheads_rivalry_extended_consent c ON c.friendship_id=f.id
 WHERE p.rivalry_room_instance_id=NEW.room_instance_id AND p.seat<NEW.human_count AND q.seat<NEW.human_count
 AND f.stats_since IS NOT NULL AND c.a_since IS NOT NULL AND c.b_since IS NOT NULL
 AND greatest(f.stats_since,c.a_since,c.b_since)<=least(p.rivalry_bound_at,q.rivalry_bound_at)
 AND NEW.recorded_at>=greatest(p.rivalry_bound_at,q.rivalry_bound_at)
 AND (SELECT count(*) FROM public.pilehead_members x WHERE x.rivalry_room_instance_id=NEW.room_instance_id AND x.rivalry_account_id=p.rivalry_account_id)=1
 AND (SELECT count(*) FROM public.pilehead_members x WHERE x.rivalry_room_instance_id=NEW.room_instance_id AND x.rivalry_account_id=q.rivalry_account_id)=1
 AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=f.account_a AND x.blocked_account_id=f.account_b) OR (x.account_id=f.account_b AND x.blocked_account_id=f.account_a))
 ORDER BY f.id FOR KEY SHARE OF c
 )
 INSERT INTO public.pileheads_rivalry_encounters(friendship_id,room_instance_id,round_no,played_at,players,a_higher)
 SELECT id,NEW.room_instance_id,NEW.round_no,NEW.recorded_at,NEW.player_count,a_higher FROM eligible ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER pileheads_capture_friendship_round AFTER INSERT ON public.pileheads_round_receipts
 FOR EACH ROW EXECUTE FUNCTION public.pileheads_capture_friendship_round();
CREATE FUNCTION public.pileheads_remove_blocked_friendship() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 DELETE FROM public.pileheads_friendships f WHERE f.stats_since IS NOT NULL AND f.account_a=least(NEW.account_id,NEW.blocked_account_id) AND f.account_b=greatest(NEW.account_id,NEW.blocked_account_id);
 RETURN NEW;
END $$;
CREATE TRIGGER pileheads_remove_blocked_friendship AFTER INSERT ON public.pileheads_match_blocks
 FOR EACH ROW EXECUTE FUNCTION public.pileheads_remove_blocked_friendship();
REVOKE ALL ON FUNCTION public.pileheads_friend_stats_action(text,text,text),public.pileheads_friend_stats_account(text),public.pileheads_capture_friendship_round(),public.pileheads_remove_blocked_friendship() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_friend_stats_action(text,text,text) TO pileheads_player_runtime_access;
GRANT EXECUTE ON FUNCTION public.pileheads_friend_stats_account(text) TO pileheads_runtime_access;
CREATE OR REPLACE FUNCTION public.pileheads_rivalry_extended_action(p_session text,p_action text,p_friend uuid,p_code text,p_seat_hash text,p_round integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; a uuid; b uuid; mine timestamptz; theirs timestamptz; v jsonb; room_id uuid;
BEGIN
 SELECT account_id INTO actor FROM public.pileheads_account_sessions WHERE token_hash=p_session AND expires_at>now();
 IF actor IS NULL OR p_action IS NULL OR p_action NOT IN ('list','status','enable','disable','round','challenge','dismiss','cancel') THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='disable' THEN
  DELETE FROM public.pileheads_rivalry_extended_consent c USING public.pileheads_friendships f WHERE c.friendship_id=f.id AND f.id=p_friend AND actor IN(f.account_a,f.account_b);
  RETURN '{"ok":true}'::jsonb;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND rivalry_extended AND rivalries AND friends AND private_history AND privacy_reviewed) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='list' OR p_action='round' THEN
  IF p_action='round' THEN
   SELECT (r.state->>'roomInstanceId')::uuid INTO room_id FROM public.pilehead_rooms r
   JOIN public.pilehead_members m ON m.code=r.code AND m.token_hash=p_seat_hash
   WHERE r.code=p_code AND r.expires_at>now() AND r.state->>'phase'='over' AND r.state->>'round'=p_round::text
   AND ((m.rivalry_account_id=actor AND m.rivalry_room_instance_id=(r.state->>'roomInstanceId')::uuid) OR EXISTS(SELECT 1 FROM public.pileheads_player_rounds p WHERE p.room_instance_id=(r.state->>'roomInstanceId')::uuid AND p.round_no=p_round AND p.account_id=actor AND p.seat=m.seat));
   IF room_id IS NULL THEN RETURN '{"ok":true,"rivals":[]}'::jsonb; END IF;
  END IF;
  SELECT coalesce(jsonb_agg(row_data ORDER BY name,id),'[]'::jsonb) INTO v FROM (
   SELECT f.id,u.display_name AS name,jsonb_build_object('id',f.id,'name',u.display_name,'stats',public.pileheads_rivalry_totals(f.id,actor=f.account_a),
    'challenge',CASE WHEN p_action='list' AND ch.sender_a<>(actor=f.account_a) AND ch.expires_at>now() AND r.expires_at>now() AND r.state->>'phase'='setup' AND r.state->>'roomInstanceId'=ch.room_instance_id::text AND (SELECT count(*) FROM public.pilehead_members m WHERE m.code=r.code)<coalesce((r.state->>'humanCount')::integer,r.capacity) THEN ch.room_code ELSE NULL END,
    'outgoing',p_action='list' AND coalesce(ch.sender_a=(actor=f.account_a) AND ch.expires_at>now(),false),
    'roundResult',CASE WHEN p_action='round' THEN (SELECT jsonb_build_object('higher',e.a_higher=(actor=f.account_a),'players',e.players) FROM public.pileheads_rivalry_encounters e WHERE e.friendship_id=f.id AND e.room_instance_id=room_id AND e.round_no=p_round) ELSE NULL END) AS row_data
   FROM public.pileheads_friendships f JOIN public.pileheads_rivalry_extended_consent c ON c.friendship_id=f.id AND c.a_since IS NOT NULL AND c.b_since IS NOT NULL
   JOIN public.pileheads_accounts u ON u.id=CASE WHEN actor=f.account_a THEN f.account_b ELSE f.account_a END
   LEFT JOIN public.pileheads_rivalry_challenges ch ON ch.friendship_id=f.id LEFT JOIN public.pilehead_rooms r ON r.code=ch.room_code
   WHERE actor IN(f.account_a,f.account_b)
    AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=f.account_a AND x.blocked_account_id=f.account_b) OR (x.account_id=f.account_b AND x.blocked_account_id=f.account_a))
    AND (p_action='list' OR EXISTS(SELECT 1 FROM public.pileheads_rivalry_encounters e WHERE e.room_instance_id=room_id AND e.round_no=p_round AND e.friendship_id=f.id))
   ORDER BY u.display_name,f.id LIMIT 50
  ) roster;
  RETURN jsonb_build_object('ok',true,'rivals',v);
 END IF;
 SELECT f.account_a,f.account_b INTO a,b FROM public.pileheads_friendships f WHERE f.id=p_friend AND actor IN(f.account_a,f.account_b) FOR UPDATE;
 IF a IS NULL OR EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=a AND x.blocked_account_id=b) OR (x.account_id=b AND x.blocked_account_id=a)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_rivalry_consents WHERE friendship_id=p_friend AND a_since IS NOT NULL AND b_since IS NOT NULL) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='enable' THEN
  INSERT INTO public.pileheads_rivalry_extended_consent(friendship_id,a_since,b_since) VALUES(p_friend,CASE WHEN actor=a THEN clock_timestamp() END,CASE WHEN actor=b THEN clock_timestamp() END)
  ON CONFLICT(friendship_id) DO UPDATE SET a_since=coalesce(pileheads_rivalry_extended_consent.a_since,EXCLUDED.a_since),b_since=coalesce(pileheads_rivalry_extended_consent.b_since,EXCLUDED.b_since);
 END IF;
 SELECT CASE WHEN actor=a THEN c.a_since ELSE c.b_since END,CASE WHEN actor=a THEN c.b_since ELSE c.a_since END INTO mine,theirs FROM public.pileheads_rivalry_extended_consent c WHERE c.friendship_id=p_friend;
 IF p_action IN ('status','enable') THEN
  RETURN jsonb_build_object('ok',true,'active',mine IS NOT NULL AND theirs IS NOT NULL,'optedIn',mine IS NOT NULL,'automatic',mine IS NOT NULL AND theirs IS NOT NULL AND EXISTS(SELECT 1 FROM public.pileheads_friendships WHERE id=p_friend AND stats_since IS NOT NULL),'stats',CASE WHEN mine IS NOT NULL AND theirs IS NOT NULL THEN public.pileheads_rivalry_totals(p_friend,actor=a) ELSE NULL END);
 END IF;
 IF mine IS NULL OR theirs IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action IN ('dismiss','cancel') THEN
  DELETE FROM public.pileheads_rivalry_challenges WHERE friendship_id=p_friend AND sender_a=CASE WHEN p_action='cancel' THEN actor=a ELSE actor<>a END;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 IF p_action='challenge' THEN
  -- A real host seat bearer, current room instance and private setup are required.
  SELECT (r.state->>'roomInstanceId')::uuid INTO room_id FROM public.pilehead_rooms r JOIN public.pilehead_members m ON m.code=r.code AND m.seat=0 AND m.token_hash=p_seat_hash
  WHERE r.code=p_code AND r.expires_at>now() AND r.state->>'phase'='setup' AND coalesce(r.state->>'publicMatch','false')<>'true'
   AND (SELECT count(*) FROM public.pilehead_members WHERE code=r.code)<coalesce((r.state->>'humanCount')::integer,r.capacity);
  IF room_id IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
  INSERT INTO public.pileheads_rivalry_challenges(friendship_id,sender_a,room_code,room_instance_id,expires_at)
  VALUES(p_friend,actor=a,p_code,room_id,now()+interval '30 minutes')
  ON CONFLICT(friendship_id) DO UPDATE SET sender_a=EXCLUDED.sender_a,room_code=EXCLUDED.room_code,room_instance_id=EXCLUDED.room_instance_id,expires_at=EXCLUDED.expires_at
  WHERE pileheads_rivalry_challenges.expires_at<=now();
  RETURN jsonb_build_object('ok',FOUND);
 END IF;
 RETURN '{"ok":false}'::jsonb;
END $$;
COMMIT;
