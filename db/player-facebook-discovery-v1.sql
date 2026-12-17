BEGIN;
-- Voluntary discoverability only, never a login or advertising identity.
CREATE TABLE public.pileheads_facebook_connections (
 account_id uuid PRIMARY KEY REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 subject_hash text NOT NULL UNIQUE CHECK(subject_hash ~ '^[0-9a-f]{64}$')
);
REVOKE ALL ON public.pileheads_facebook_connections FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pileheads_facebook_connections TO pileheads_player_runtime_access;
-- Do not expand player-runtime access to the block list or other accounts.
CREATE FUNCTION public.pileheads_facebook_matches(p_session text,p_hashes text[])
RETURNS TABLE(subject_hash text,display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT f.subject_hash,a.display_name FROM public.pileheads_account_sessions actor
 JOIN public.pileheads_facebook_connections own ON own.account_id=actor.account_id
 JOIN public.pileheads_facebook_connections f ON f.account_id<>actor.account_id
 JOIN public.pileheads_accounts a ON a.id=f.account_id
 WHERE actor.token_hash=p_session AND actor.expires_at>now() AND cardinality(p_hashes)<=100
 AND f.subject_hash=ANY(p_hashes) AND NOT EXISTS(SELECT 1 FROM public.pileheads_match_blocks b WHERE (b.account_id=actor.account_id AND b.blocked_account_id=f.account_id) OR (b.blocked_account_id=actor.account_id AND b.account_id=f.account_id))
 ORDER BY f.subject_hash LIMIT 20
$$;
REVOKE ALL ON FUNCTION public.pileheads_facebook_matches(text,text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_facebook_matches(text,text[]) TO pileheads_player_runtime_access;
COMMIT;
