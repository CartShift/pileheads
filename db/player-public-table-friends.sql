-- Extend post-round friend requests to verified completed Quick Play assignments.
-- Does not bind public seats or extend the automatic statistics scope.
BEGIN;
ALTER TABLE public.pileheads_table_friend_requests ADD COLUMN declined boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.pileheads_table_friend_action(p_session text,p_action text,p_code text,p_token_hash text,p_round integer,p_target integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; own_seat smallint; own_bound uuid; other_bound uuid; other_hash text; game jsonb; room_id uuid; expiry timestamptz; offer public.pileheads_table_friend_requests%ROWTYPE; fid uuid; agreed timestamptz; seats jsonb; public_room boolean; assigned_a uuid; assigned_b uuid;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('status','send','accept','decline','cancel') OR p_round IS NULL OR p_round<1 OR p_code IS NULL OR p_token_hash IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT account_id INTO actor FROM public.pileheads_account_sessions WHERE token_hash=p_session AND expires_at>now();
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND accounts AND friends AND rivalries AND rivalry_extended AND friendship_rivalries AND private_history AND round_history AND privacy_reviewed) THEN RETURN '{"ok":false}'::jsonb; END IF;
 -- Serialize writes with room transitions and each other; status reads do not lock.
 IF p_action='status' THEN
  SELECT r.state,r.expires_at INTO game,expiry FROM public.pilehead_rooms r WHERE r.code=p_code AND r.expires_at>now() AND r.status='finished';
 ELSE
  SELECT r.state,r.expires_at INTO game,expiry FROM public.pilehead_rooms r WHERE r.code=p_code AND r.expires_at>now() AND r.status='finished' FOR UPDATE;
 END IF;
 IF game IS NULL OR game->>'phase' IS DISTINCT FROM 'over' OR game->>'round' IS DISTINCT FROM p_round::text OR game->>'tournamentWithdrawal'='true' OR game->>'roomInstanceId' IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 room_id=(game->>'roomInstanceId')::uuid;
 public_room=coalesce(game->>'publicMatch'='true',false);
 IF public_room THEN
  -- Only the completed public three-round match, with its real assigned accounts.
  IF p_round<>3 OR game->>'roundLimit' IS DISTINCT FROM '3' THEN RETURN '{"ok":false}'::jsonb; END IF;
  SELECT o.account_a,o.account_b INTO assigned_a,assigned_b FROM public.pileheads_match_offers o
  WHERE o.room_code=p_code AND o.expires_at>now() AND o.ready_a AND o.ready_b AND o.seat_key_version IS NOT NULL;
  IF assigned_a IS NULL OR assigned_b IS NULL OR actor NOT IN(assigned_a,assigned_b) THEN RETURN '{"ok":false}'::jsonb; END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_round_receipts r WHERE r.room_instance_id=room_id AND r.round_no=p_round AND r.player_count=r.human_count AND r.rules_version='pilehead-1.8.0' AND r.expires_at>now()) THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT m.seat,CASE WHEN public_room THEN CASE m.seat WHEN 0 THEN assigned_a WHEN 1 THEN assigned_b END ELSE m.rivalry_account_id END INTO own_seat,own_bound FROM public.pilehead_members m WHERE m.code=p_code AND m.token_hash=p_token_hash;
 IF own_seat IS NULL OR (public_room AND own_bound IS DISTINCT FROM actor) OR (own_bound IS NOT NULL AND own_bound<>actor) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF public_room AND EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=assigned_a AND b.blocked_account_id=assigned_b) OR (b.account_id=assigned_b AND b.blocked_account_id=assigned_a)) THEN
  IF p_action='status' THEN RETURN '{"ok":true,"seats":[]}'::jsonb; END IF;
  RETURN '{"ok":false}'::jsonb;
 END IF;
 IF public_room AND EXISTS(SELECT 1 FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND r.room_instance_id=room_id AND r.round_no=p_round AND r.declined) THEN
  IF p_action='status' THEN RETURN '{"ok":true,"seats":[]}'::jsonb; END IF;
  RETURN '{"ok":false}'::jsonb;
 END IF;
 IF p_action='status' THEN
  WITH members AS (
   SELECT m.*,CASE WHEN public_room THEN CASE m.seat WHEN 0 THEN assigned_a WHEN 1 THEN assigned_b END ELSE m.rivalry_account_id END AS bound_account
   FROM public.pilehead_members m WHERE m.code=p_code AND (NOT public_room OR m.seat IN(0,1))
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('seat',m.seat,'state',
   CASE WHEN EXISTS(SELECT 1 FROM public.pileheads_friendships f WHERE f.account_a=least(actor,m.bound_account) AND f.account_b=greatest(actor,m.bound_account) AND f.stats_since IS NOT NULL) THEN 'connected'
    WHEN incoming.sender_account IS NOT NULL THEN 'received'
    WHEN outgoing.sender_account=actor THEN 'sent'
    ELSE 'available' END) ORDER BY m.seat),'[]'::jsonb) INTO seats
  FROM members m
  LEFT JOIN public.pileheads_table_friend_requests incoming ON incoming.code=m.code AND incoming.sender_seat=m.seat AND incoming.target_seat=own_seat AND incoming.sender_hash=m.token_hash AND incoming.target_hash=p_token_hash AND incoming.room_instance_id=room_id AND incoming.round_no=p_round AND incoming.expires_at>now()
   AND incoming.sender_account<>actor AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=incoming.sender_account) OR (b.account_id=incoming.sender_account AND b.blocked_account_id=actor))
  LEFT JOIN public.pileheads_table_friend_requests outgoing ON outgoing.code=m.code AND outgoing.sender_seat=own_seat AND outgoing.target_seat=m.seat AND outgoing.sender_hash=p_token_hash AND outgoing.target_hash=m.token_hash AND outgoing.room_instance_id=room_id AND outgoing.round_no=p_round AND outgoing.expires_at>now()
  WHERE m.code=p_code AND m.seat<>own_seat AND (m.bound_account IS NULL OR m.bound_account<>actor)
   AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=m.bound_account) OR (b.account_id=m.bound_account AND b.blocked_account_id=actor));
  RETURN jsonb_build_object('ok',true,'seats',seats);
 END IF;
 IF p_target IS NULL OR p_target<0 OR p_target>4 OR p_target=own_seat OR (public_room AND p_target NOT IN(0,1)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT m.token_hash,CASE WHEN public_room THEN CASE m.seat WHEN 0 THEN assigned_a WHEN 1 THEN assigned_b END ELSE m.rivalry_account_id END INTO other_hash,other_bound FROM public.pilehead_members m WHERE m.code=p_code AND m.seat=p_target;
 IF other_hash IS NULL OR other_bound=actor OR EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=other_bound) OR (b.account_id=other_bound AND b.blocked_account_id=actor)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='send' THEN
  IF other_bound IS NOT NULL AND EXISTS(SELECT 1 FROM public.pileheads_friendships f WHERE f.account_a=least(actor,other_bound) AND f.account_b=greatest(actor,other_bound) AND f.stats_since IS NOT NULL) THEN RETURN '{"ok":true}'::jsonb; END IF;
  INSERT INTO public.pileheads_table_friend_requests(code,room_instance_id,round_no,sender_seat,target_seat,sender_account,sender_hash,target_hash,expires_at)
  VALUES(p_code,room_id,p_round,own_seat,p_target,actor,p_token_hash,other_hash,least(expiry,now()+interval '10 minutes'))
  ON CONFLICT(code,sender_seat,target_seat) DO UPDATE SET room_instance_id=EXCLUDED.room_instance_id,round_no=EXCLUDED.round_no,sender_account=EXCLUDED.sender_account,sender_hash=EXCLUDED.sender_hash,target_hash=EXCLUDED.target_hash,expires_at=EXCLUDED.expires_at
  WHERE pileheads_table_friend_requests.expires_at<=now() OR pileheads_table_friend_requests.room_instance_id<>room_id OR pileheads_table_friend_requests.round_no<>p_round OR pileheads_table_friend_requests.sender_hash<>p_token_hash OR pileheads_table_friend_requests.target_hash<>other_hash;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 IF p_action='cancel' THEN
  DELETE FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND r.sender_seat=own_seat AND r.target_seat=p_target AND r.sender_account=actor AND r.sender_hash=p_token_hash;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 SELECT r.* INTO offer FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND r.sender_seat=p_target AND r.target_seat=own_seat AND r.room_instance_id=room_id AND r.round_no=p_round AND r.sender_hash=other_hash AND r.target_hash=p_token_hash AND r.expires_at>now() FOR UPDATE;
 IF offer.sender_account IS NULL OR offer.sender_account=actor OR (other_bound IS NOT NULL AND other_bound<>offer.sender_account) OR EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=offer.sender_account) OR (b.account_id=offer.sender_account AND b.blocked_account_id=actor)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='decline' THEN
  IF public_room THEN
   UPDATE public.pileheads_table_friend_requests r SET declined=true WHERE r.code=p_code AND r.sender_seat=p_target AND r.target_seat=own_seat;
  ELSE
   DELETE FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND r.sender_seat=p_target AND r.target_seat=own_seat;
  END IF;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 -- Do not associate a second seat with either account.
 IF EXISTS(SELECT 1 FROM public.pilehead_members m WHERE m.code=p_code AND m.seat NOT IN(own_seat,p_target) AND m.rivalry_account_id IN(actor,offer.sender_account)) THEN RETURN '{"ok":false}'::jsonb; END IF;
 agreed=clock_timestamp();
 INSERT INTO public.pileheads_friendships(account_a,account_b,stats_since) VALUES(least(actor,offer.sender_account),greatest(actor,offer.sender_account),agreed)
 ON CONFLICT(account_a,account_b) DO UPDATE SET stats_since=coalesce(pileheads_friendships.stats_since,EXCLUDED.stats_since) RETURNING id INTO fid;
 INSERT INTO public.pileheads_rivalry_consents(friendship_id,a_since,b_since) VALUES(fid,agreed,agreed)
 ON CONFLICT(friendship_id) DO UPDATE SET a_since=coalesce(pileheads_rivalry_consents.a_since,EXCLUDED.a_since),b_since=coalesce(pileheads_rivalry_consents.b_since,EXCLUDED.b_since);
 INSERT INTO public.pileheads_rivalry_extended_consent(friendship_id,a_since,b_since) VALUES(fid,agreed,agreed)
 ON CONFLICT(friendship_id) DO UPDATE SET a_since=coalesce(pileheads_rivalry_extended_consent.a_since,EXCLUDED.a_since),b_since=coalesce(pileheads_rivalry_extended_consent.b_since,EXCLUDED.b_since);
 -- Bind only after mutual agreement, enabling future rematches, never this completed round.
 IF NOT public_room THEN
 UPDATE public.pilehead_members m SET rivalry_account_id=CASE WHEN m.seat=own_seat THEN actor ELSE offer.sender_account END,rivalry_room_instance_id=room_id,rivalry_bound_at=agreed
 WHERE m.code=p_code AND m.seat IN(own_seat,p_target);
 END IF;
 DELETE FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND ((r.sender_seat=own_seat AND r.target_seat=p_target) OR (r.sender_seat=p_target AND r.target_seat=own_seat));
 RETURN '{"ok":true}'::jsonb;
END $$;

COMMIT;
