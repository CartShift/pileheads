-- Optional extended rivalries. Apply AFTER player-rivalries-v1, only with retention review.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN rivalry_extended boolean NOT NULL DEFAULT false;
ALTER TABLE public.pileheads_product_settings ADD CHECK(NOT rivalry_extended OR (rivalries AND friends AND private_history AND privacy_reviewed));
CREATE TABLE public.pileheads_rivalry_extended_consent (
 friendship_id uuid PRIMARY KEY REFERENCES public.pileheads_rivalry_consents(friendship_id) ON DELETE CASCADE,
 a_since timestamptz, b_since timestamptz,
 CHECK(a_since IS NOT NULL OR b_since IS NOT NULL)
);
-- Minimal independent ledger. No FK to expiring receipts; withdrawal/deletion cascades.
CREATE TABLE public.pileheads_rivalry_encounters (
 friendship_id uuid NOT NULL REFERENCES public.pileheads_rivalry_extended_consent(friendship_id) ON DELETE CASCADE,
 room_instance_id uuid NOT NULL, round_no integer NOT NULL CHECK(round_no>=1),
 played_at timestamptz NOT NULL, players smallint NOT NULL CHECK(players BETWEEN 2 AND 5),
 a_higher boolean NOT NULL,
 PRIMARY KEY(friendship_id,room_instance_id,round_no)
);
CREATE INDEX pileheads_rivalry_recent_idx ON public.pileheads_rivalry_encounters(friendship_id,played_at DESC,room_instance_id,round_no DESC);
CREATE TABLE public.pileheads_rivalry_challenges (
 friendship_id uuid PRIMARY KEY REFERENCES public.pileheads_rivalry_extended_consent(friendship_id) ON DELETE CASCADE,
 sender_a boolean NOT NULL, room_code varchar(10) NOT NULL REFERENCES public.pilehead_rooms(code) ON DELETE CASCADE,
 room_instance_id uuid NOT NULL, expires_at timestamptz NOT NULL
);
-- Statement trigger sees the complete batch of personal associations from terminal CAS.
-- No data from unconsented, bot, abandoned, or nonofficial rounds.
CREATE FUNCTION public.pileheads_capture_rivalry() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND rivalry_extended AND rivalries AND private_history AND friends AND privacy_reviewed) THEN RETURN NULL; END IF;
 WITH eligible AS MATERIALIZED (
  SELECT f.id,r.room_instance_id,r.round_no,r.recorded_at,r.player_count,
    r.placements[p.seat+1]<r.placements[q.seat+1] AS a_higher
  FROM inserted p JOIN inserted q ON p.room_instance_id=q.room_instance_id AND p.round_no=q.round_no AND p.account_id<q.account_id
  JOIN public.pileheads_friendships f ON f.account_a=p.account_id AND f.account_b=q.account_id
  JOIN public.pileheads_rivalry_extended_consent c ON c.friendship_id=f.id
  JOIN public.pileheads_round_receipts r ON r.room_instance_id=p.room_instance_id AND r.round_no=p.round_no
  WHERE c.a_since IS NOT NULL AND c.b_since IS NOT NULL AND r.recorded_at>greatest(c.a_since,c.b_since)
   AND r.human_count=r.player_count AND r.rules_version='pilehead-1.8.0' AND r.expires_at>now()
   AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=f.account_a AND x.blocked_account_id=f.account_b) OR (x.account_id=f.account_b AND x.blocked_account_id=f.account_a))
  ORDER BY f.id FOR KEY SHARE OF c
 )
 INSERT INTO public.pileheads_rivalry_encounters(friendship_id,room_instance_id,round_no,played_at,players,a_higher)
 SELECT id,room_instance_id,round_no,recorded_at,player_count,a_higher FROM eligible ON CONFLICT DO NOTHING;
 RETURN NULL;
END $$;
CREATE TRIGGER pileheads_capture_rivalry AFTER INSERT ON public.pileheads_player_rounds
 REFERENCING NEW TABLE AS inserted FOR EACH STATEMENT EXECUTE FUNCTION public.pileheads_capture_rivalry();
-- A block resets extended consent and deletes encounters/challenges.
CREATE FUNCTION public.pileheads_revoke_blocked_rivalry() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 DELETE FROM public.pileheads_rivalry_extended_consent c USING public.pileheads_friendships f
 WHERE c.friendship_id=f.id AND f.account_a=least(NEW.account_id,NEW.blocked_account_id) AND f.account_b=greatest(NEW.account_id,NEW.blocked_account_id);
 RETURN NEW;
END $$;
CREATE TRIGGER pileheads_revoke_blocked_rivalry AFTER INSERT ON public.pileheads_match_blocks FOR EACH ROW EXECUTE FUNCTION public.pileheads_revoke_blocked_rivalry();
-- Helper returns only aggregate own-perspective data; never exposed to runtime.
CREATE FUNCTION public.pileheads_rivalry_totals(p_friend uuid,p_actor_a boolean) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $$
 WITH e AS (
 SELECT (a_higher=p_actor_a) AS ahead,players,row_number() OVER(ORDER BY played_at DESC,room_instance_id,round_no DESC) AS seq
 FROM public.pileheads_rivalry_encounters WHERE friendship_id=p_friend
 ), t AS (
 SELECT count(*) AS games,count(*) FILTER(WHERE ahead) AS higher,count(*) FILTER(WHERE players=2) AS duels,
 count(*) FILTER(WHERE players=2 AND ahead) AS duel_wins,
 count(*) FILTER(WHERE players>2) AS group_games,count(*) FILTER(WHERE players>2 AND ahead) AS group_higher,
 coalesce(jsonb_agg(CASE WHEN ahead THEN 'W' ELSE 'L' END ORDER BY seq) FILTER(WHERE seq<=5),'[]'::jsonb) AS recent FROM e
 )
 SELECT jsonb_build_object('games',games,'higher',higher,'duels',duels,'duelWins',duel_wins,'groupGames',group_games,'groupHigher',group_higher,'recent',recent,
 'streak',CASE WHEN games=0 THEN 0 ELSE (coalesce((SELECT min(seq) FROM e WHERE ahead<>(SELECT ahead FROM e WHERE seq=1)),games+1)-1)*CASE WHEN (SELECT ahead FROM e WHERE seq=1) THEN 1 ELSE -1 END END) FROM t
$$;
CREATE FUNCTION public.pileheads_rivalry_extended_action(p_session text,p_action text,p_friend uuid,p_code text,p_seat_hash text,p_round integer) RETURNS jsonb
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
   JOIN public.pileheads_player_rounds p ON p.room_instance_id=(r.state->>'roomInstanceId')::uuid AND p.round_no=(r.state->>'round')::integer AND p.account_id=actor AND p.seat=m.seat
   WHERE r.code=p_code AND r.expires_at>now() AND r.state->>'phase'='over' AND r.state->>'round'=p_round::text;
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
  RETURN jsonb_build_object('ok',true,'active',mine IS NOT NULL AND theirs IS NOT NULL,'optedIn',mine IS NOT NULL,'stats',CASE WHEN mine IS NOT NULL AND theirs IS NOT NULL THEN public.pileheads_rivalry_totals(p_friend,actor=a) ELSE NULL END);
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
REVOKE ALL ON FUNCTION public.pileheads_capture_rivalry(),public.pileheads_revoke_blocked_rivalry(),public.pileheads_rivalry_totals(uuid,boolean),public.pileheads_rivalry_extended_action(text,text,uuid,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_rivalry_extended_action(text,text,uuid,text,text,integer) TO pileheads_player_runtime_access;
COMMIT;
