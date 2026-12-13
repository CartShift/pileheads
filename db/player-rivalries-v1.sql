-- Release-gated private rivalry read model. Explicit operator migration only.
-- Depends on friends, shared personal receipts, settings, and match blocks.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN rivalries boolean NOT NULL DEFAULT false;
ALTER TABLE public.pileheads_product_settings ADD CHECK(NOT rivalries OR (friends AND private_history AND privacy_reviewed));
CREATE TABLE public.pileheads_rivalry_consents (
 friendship_id uuid PRIMARY KEY REFERENCES public.pileheads_friendships(id) ON DELETE CASCADE,
 a_since timestamptz,
 b_since timestamptz,
 CHECK(a_since IS NOT NULL OR b_since IS NOT NULL)
);
CREATE FUNCTION public.pileheads_rivalry_action(p_session text,p_action text,p_friend uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; a uuid; b uuid; mine timestamptz; theirs timestamptz; cutoff timestamptz; stats jsonb;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('enable','disable','status') OR p_friend IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT s.account_id INTO actor FROM public.pileheads_account_sessions s WHERE s.token_hash=p_session AND s.expires_at>now();
 IF actor IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 -- Lock the connection for consent mutations; removing a friendship cascades.
 SELECT f.account_a,f.account_b INTO a,b FROM public.pileheads_friendships f
 WHERE f.id=p_friend AND actor IN(f.account_a,f.account_b) FOR UPDATE;
 IF a IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='disable' THEN
  -- Either participant can reset shared visibility, even when feature paused.
  DELETE FROM public.pileheads_rivalry_consents WHERE friendship_id=p_friend;
  RETURN '{"ok":true,"active":false,"optedIn":false}'::jsonb;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND rivalries AND friends AND private_history AND privacy_reviewed)
 OR EXISTS(SELECT 1 FROM public.pileheads_match_blocks x WHERE (x.account_id=a AND x.blocked_account_id=b) OR (x.account_id=b AND x.blocked_account_id=a)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='enable' THEN
  INSERT INTO public.pileheads_rivalry_consents(friendship_id,a_since,b_since)
  VALUES(p_friend,CASE WHEN actor=a THEN clock_timestamp() END,CASE WHEN actor=b THEN clock_timestamp() END)
  ON CONFLICT(friendship_id) DO UPDATE SET
   a_since=coalesce(pileheads_rivalry_consents.a_since,EXCLUDED.a_since),
   b_since=coalesce(pileheads_rivalry_consents.b_since,EXCLUDED.b_since);
 END IF;
 SELECT CASE WHEN actor=a THEN c.a_since ELSE c.b_since END,CASE WHEN actor=a THEN c.b_since ELSE c.a_since END
 INTO mine,theirs FROM public.pileheads_rivalry_consents c WHERE c.friendship_id=p_friend;
 IF mine IS NULL OR theirs IS NULL THEN RETURN jsonb_build_object('ok',true,'active',false,'optedIn',mine IS NOT NULL); END IF;
 cutoff=greatest(mine,theirs);
 -- Only future completed two-human rounds where both separately chose to save
 -- personal history. Never expose room IDs, account IDs, dates or raw events.
 -- Read from authoritative receipts, independently of room TTL.
 WITH encounters AS (
  SELECT (r.placements[p.seat+1]<r.placements[q.seat+1]) AS won,
   row_number() OVER(ORDER BY r.recorded_at DESC,r.room_instance_id,r.round_no DESC) AS seq
  FROM public.pileheads_player_rounds p JOIN public.pileheads_player_rounds q
   ON q.room_instance_id=p.room_instance_id AND q.round_no=p.round_no
  JOIN public.pileheads_round_receipts r ON r.room_instance_id=p.room_instance_id AND r.round_no=p.round_no
  WHERE p.account_id=actor AND q.account_id=CASE WHEN actor=a THEN b ELSE a END
   AND r.player_count=2 AND r.human_count=2 AND r.expires_at>now()
   AND r.recorded_at>cutoff AND r.recorded_at>now()-interval '90 days'
 ), summary AS (
  SELECT count(*) AS games,count(*) FILTER(WHERE won) AS wins,
   coalesce(jsonb_agg(CASE WHEN won THEN 'W' ELSE 'L' END ORDER BY seq) FILTER(WHERE seq<=5),'[]'::jsonb) AS recent
  FROM encounters
 ), newest AS (SELECT won FROM encounters WHERE seq=1)
 SELECT jsonb_build_object('games',s.games,'wins',s.wins,'losses',s.games-s.wins,
  'recent',s.recent,'streak',CASE WHEN s.games=0 THEN 0 ELSE
   (coalesce((SELECT min(e.seq) FROM encounters e CROSS JOIN newest n WHERE e.won<>n.won),s.games+1)-1)
   * CASE WHEN (SELECT won FROM newest) THEN 1 ELSE -1 END END)
 INTO stats FROM summary s;
 RETURN jsonb_build_object('ok',true,'active',true,'optedIn',true,'windowDays',90,'stats',stats);
END $$;
REVOKE ALL ON FUNCTION public.pileheads_rivalry_action(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_rivalry_action(text,text,uuid) TO pileheads_player_runtime_access;
COMMIT;
