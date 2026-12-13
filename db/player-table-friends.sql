-- Seat-scoped friendship invitations after a verified completed private round.
-- Additive, apply after v3. No new public identity or permanent requests.
BEGIN;
CREATE TABLE public.pileheads_table_friend_requests (
 code varchar(10) NOT NULL,
 room_instance_id uuid NOT NULL,
 round_no integer NOT NULL CHECK(round_no>=1),
 sender_seat smallint NOT NULL CHECK(sender_seat BETWEEN 0 AND 4),
 target_seat smallint NOT NULL CHECK(target_seat BETWEEN 0 AND 4 AND target_seat<>sender_seat),
 sender_account uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 sender_hash text NOT NULL,
 target_hash text NOT NULL,
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(code,sender_seat,target_seat),
 FOREIGN KEY(code,sender_seat) REFERENCES public.pilehead_members(code,seat) ON DELETE CASCADE,
 FOREIGN KEY(code,target_seat) REFERENCES public.pilehead_members(code,seat) ON DELETE CASCADE
);
CREATE FUNCTION public.pileheads_table_friend_action(p_session text,p_action text,p_code text,p_token_hash text,p_round integer,p_target integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; own_seat smallint; own_bound uuid; other_bound uuid; other_hash text; game jsonb; room_id uuid; expiry timestamptz; offer public.pileheads_table_friend_requests%ROWTYPE; fid uuid; agreed timestamptz; seats jsonb;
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
 IF game IS NULL OR game->>'phase' IS DISTINCT FROM 'over' OR game->>'round' IS DISTINCT FROM p_round::text OR game->>'publicMatch'='true' OR game->>'tournamentWithdrawal'='true' OR game->>'roomInstanceId' IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 room_id=(game->>'roomInstanceId')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_round_receipts r WHERE r.room_instance_id=room_id AND r.round_no=p_round AND r.player_count=r.human_count AND r.rules_version='pilehead-1.8.0' AND r.expires_at>now()) THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT m.seat,m.rivalry_account_id INTO own_seat,own_bound FROM public.pilehead_members m WHERE m.code=p_code AND m.token_hash=p_token_hash;
 IF own_seat IS NULL OR (own_bound IS NOT NULL AND own_bound<>actor) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='status' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('seat',m.seat,'state',
   CASE WHEN EXISTS(SELECT 1 FROM public.pileheads_friendships f WHERE f.account_a=least(actor,m.rivalry_account_id) AND f.account_b=greatest(actor,m.rivalry_account_id) AND f.stats_since IS NOT NULL) THEN 'connected'
    WHEN incoming.sender_account IS NOT NULL THEN 'received'
    WHEN outgoing.sender_account=actor THEN 'sent'
    ELSE 'available' END) ORDER BY m.seat),'[]'::jsonb) INTO seats
  FROM public.pilehead_members m
  LEFT JOIN public.pileheads_table_friend_requests incoming ON incoming.code=m.code AND incoming.sender_seat=m.seat AND incoming.target_seat=own_seat AND incoming.sender_hash=m.token_hash AND incoming.target_hash=p_token_hash AND incoming.room_instance_id=room_id AND incoming.round_no=p_round AND incoming.expires_at>now()
   AND incoming.sender_account<>actor AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=incoming.sender_account) OR (b.account_id=incoming.sender_account AND b.blocked_account_id=actor))
  LEFT JOIN public.pileheads_table_friend_requests outgoing ON outgoing.code=m.code AND outgoing.sender_seat=own_seat AND outgoing.target_seat=m.seat AND outgoing.sender_hash=p_token_hash AND outgoing.target_hash=m.token_hash AND outgoing.room_instance_id=room_id AND outgoing.round_no=p_round AND outgoing.expires_at>now()
  WHERE m.code=p_code AND m.seat<>own_seat AND (m.rivalry_account_id IS NULL OR m.rivalry_account_id<>actor)
   AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor AND b.blocked_account_id=m.rivalry_account_id) OR (b.account_id=m.rivalry_account_id AND b.blocked_account_id=actor));
  RETURN jsonb_build_object('ok',true,'seats',seats);
 END IF;
 IF p_target IS NULL OR p_target<0 OR p_target>4 OR p_target=own_seat THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT m.token_hash,m.rivalry_account_id INTO other_hash,other_bound FROM public.pilehead_members m WHERE m.code=p_code AND m.seat=p_target;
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
 IF p_action='decline' THEN DELETE FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND r.sender_seat=p_target AND r.target_seat=own_seat;RETURN '{"ok":true}'::jsonb; END IF;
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
 UPDATE public.pilehead_members m SET rivalry_account_id=CASE WHEN m.seat=own_seat THEN actor ELSE offer.sender_account END,rivalry_room_instance_id=room_id,rivalry_bound_at=agreed
 WHERE m.code=p_code AND m.seat IN(own_seat,p_target);
 DELETE FROM public.pileheads_table_friend_requests r WHERE r.code=p_code AND ((r.sender_seat=own_seat AND r.target_seat=p_target) OR (r.sender_seat=p_target AND r.target_seat=own_seat));
 RETURN '{"ok":true}'::jsonb;
END $$;
REVOKE ALL ON FUNCTION public.pileheads_table_friend_action(text,text,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_table_friend_action(text,text,text,text,integer,integer) TO pileheads_player_runtime_access;
COMMIT;
