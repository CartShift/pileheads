-- Opt-in Web Push; apply after account/friend/rivalry v3 migrations.
BEGIN;
ALTER TABLE public.pileheads_product_settings ADD COLUMN challenge_push boolean NOT NULL DEFAULT false;
CREATE TABLE public.pileheads_push_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_hash text NOT NULL UNIQUE REFERENCES public.pileheads_account_sessions(token_hash) ON DELETE CASCADE,
 endpoint text NOT NULL UNIQUE CHECK(char_length(endpoint) BETWEEN 20 AND 700 AND endpoint LIKE 'https://%'),
 p256dh text NOT NULL CHECK(p256dh ~ '^[A-Za-z0-9_-]{87}$'),
 auth text NOT NULL CHECK(auth ~ '^[A-Za-z0-9_-]{22}$'),
 vapid_key text NOT NULL CHECK(vapid_key ~ '^[A-Za-z0-9_-]{87}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 last_delivery_at timestamptz,
 last_challenge_friend uuid,
 last_challenge_expires timestamptz
);
-- Only narrowly scoped functions may expose or write subscriptions. Account/session
-- deletion cascades without introducing a second long-lived account identity.
CREATE FUNCTION public.pileheads_push_subscription_action(p_session text,p_action text,p_endpoint text,p_p256dh text,p_auth text,p_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE actor uuid; subscribed boolean;
BEGIN
 SELECT s.account_id INTO actor FROM public.pileheads_account_sessions s WHERE s.token_hash=p_session AND s.expires_at>now();
 IF actor IS NULL OR p_action IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='disable' THEN
  DELETE FROM public.pileheads_push_subscriptions WHERE session_hash=p_session;
  RETURN '{"ok":true,"registered":false}'::jsonb;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND challenge_push AND accounts AND privacy_reviewed AND friends AND rivalry_extended) THEN RETURN '{"ok":false}'::jsonb; END IF;
 IF p_action='status' THEN
  SELECT EXISTS(SELECT 1 FROM public.pileheads_push_subscriptions WHERE session_hash=p_session AND endpoint=p_endpoint AND vapid_key=p_key) INTO subscribed;
  RETURN jsonb_build_object('ok',true,'registered',subscribed);
 END IF;
 IF p_action<>'enable' OR p_endpoint IS NULL OR p_p256dh IS NULL OR p_auth IS NULL OR p_key IS NULL THEN RETURN '{"ok":false}'::jsonb; END IF;
 -- Serialize device registrations for one account, including the five-device cap.
 PERFORM 1 FROM public.pileheads_accounts WHERE id=actor FOR UPDATE;
 IF NOT FOUND THEN RETURN '{"ok":false}'::jsonb; END IF;
 DELETE FROM public.pileheads_push_subscriptions p USING public.pileheads_account_sessions s
 WHERE p.session_hash=s.token_hash AND s.account_id=actor AND s.expires_at<=now();
 IF NOT EXISTS(SELECT 1 FROM public.pileheads_push_subscriptions WHERE session_hash=p_session)
 AND (SELECT count(*) FROM public.pileheads_push_subscriptions p JOIN public.pileheads_account_sessions s ON s.token_hash=p.session_hash WHERE s.account_id=actor)>=5
 THEN RETURN '{"ok":false}'::jsonb; END IF;
 -- Never transfer a browser endpoint from another live account session.
 BEGIN
  INSERT INTO public.pileheads_push_subscriptions(session_hash,endpoint,p256dh,auth,vapid_key)
  VALUES(p_session,p_endpoint,p_p256dh,p_auth,p_key)
  ON CONFLICT(session_hash) DO UPDATE SET endpoint=EXCLUDED.endpoint,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,vapid_key=EXCLUDED.vapid_key;
 EXCEPTION WHEN unique_violation OR check_violation OR foreign_key_violation THEN RETURN '{"ok":false}'::jsonb;
 END;
 RETURN '{"ok":true,"registered":true}'::jsonb;
END $$;
CREATE FUNCTION public.pileheads_claim_challenge_push(p_session text,p_friend uuid,p_code text,p_key text)
RETURNS TABLE(id uuid,endpoint text,p256dh text,auth text,ttl integer)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH eligible AS MATERIALIZED (
  SELECT f.id AS friend_id,CASE WHEN s.account_id=f.account_a THEN f.account_b ELSE f.account_a END AS recipient,
   ch.expires_at AS challenge_expires,least(ch.expires_at,r.expires_at) AS expires
  FROM public.pileheads_account_sessions s
  JOIN public.pileheads_friendships f ON f.id=p_friend AND s.account_id IN(f.account_a,f.account_b)
  JOIN public.pileheads_rivalry_consents c ON c.friendship_id=f.id AND c.a_since IS NOT NULL AND c.b_since IS NOT NULL
  JOIN public.pileheads_rivalry_extended_consent x ON x.friendship_id=f.id AND x.a_since IS NOT NULL AND x.b_since IS NOT NULL
  JOIN public.pileheads_rivalry_challenges ch ON ch.friendship_id=f.id AND ch.sender_a=(s.account_id=f.account_a) AND ch.room_code=p_code
  JOIN public.pilehead_rooms r ON r.code=ch.room_code AND r.state->>'roomInstanceId'=ch.room_instance_id::text
  WHERE s.token_hash=p_session AND s.expires_at>now() AND ch.expires_at>now() AND r.expires_at>now()
   AND r.state->>'phase'='setup' AND coalesce(r.state->>'publicMatch','false')<>'true'
   AND (SELECT count(*) FROM public.pilehead_members m WHERE m.code=r.code)<coalesce((r.state->>'humanCount')::integer,r.capacity)
   AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=f.account_a AND b.blocked_account_id=f.account_b) OR (b.account_id=f.account_b AND b.blocked_account_id=f.account_a))
   AND EXISTS(SELECT 1 FROM public.pileheads_product_settings WHERE singleton AND challenge_push AND accounts AND privacy_reviewed AND friends AND rivalries AND rivalry_extended AND private_history)
 ), candidates AS (
  SELECT p.id AS sub_id,e.friend_id,e.challenge_expires,e.expires
  FROM eligible e JOIN public.pileheads_account_sessions s ON s.account_id=e.recipient AND s.expires_at>now()
  JOIN public.pileheads_push_subscriptions p ON p.session_hash=s.token_hash AND p.vapid_key=p_key
  ORDER BY p.created_at DESC,p.id LIMIT 5
 ), claimed AS (
  UPDATE public.pileheads_push_subscriptions p SET last_delivery_at=now(),last_challenge_friend=c.friend_id,last_challenge_expires=c.challenge_expires
  FROM candidates c WHERE p.id=c.sub_id AND p.vapid_key=p_key
   AND (p.last_delivery_at IS NULL OR p.last_delivery_at<=now()-interval '15 seconds')
   AND (p.last_challenge_friend IS DISTINCT FROM c.friend_id OR p.last_challenge_expires IS DISTINCT FROM c.challenge_expires)
  RETURNING p.id,p.endpoint,p.p256dh,p.auth,least(300,greatest(0,floor(extract(epoch FROM c.expires-now()))::integer)) AS ttl
 ) SELECT claimed.id,claimed.endpoint,claimed.p256dh,claimed.auth,claimed.ttl FROM claimed WHERE claimed.ttl>0
$$;
CREATE FUNCTION public.pileheads_drop_expired_push(p_id uuid,p_endpoint text,p_key text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 DELETE FROM public.pileheads_push_subscriptions WHERE id=p_id AND endpoint=p_endpoint AND vapid_key=p_key
$$;
REVOKE ALL ON TABLE public.pileheads_push_subscriptions FROM PUBLIC,pileheads_player_runtime_access,pileheads_runtime_access;
REVOKE ALL ON FUNCTION public.pileheads_push_subscription_action(text,text,text,text,text,text),public.pileheads_claim_challenge_push(text,uuid,text,text),public.pileheads_drop_expired_push(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_push_subscription_action(text,text,text,text,text,text),public.pileheads_claim_challenge_push(text,uuid,text,text),public.pileheads_drop_expired_push(uuid,text,text) TO pileheads_player_runtime_access;
COMMIT;
