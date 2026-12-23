-- Owner-approved migration on the scoped growth database.
-- Security counters are separate from analytics; no raw IP or address hashes.
-- Resend account daily limit verified as 100; reserve 20 for other mail.
BEGIN;
CREATE TABLE IF NOT EXISTS pileheads_waitlist_ip_daily (
  day date NOT NULL,
  bucket text NOT NULL CHECK(bucket ~ '^[a-f0-9]{64}$'),
  hits integer NOT NULL CHECK(hits BETWEEN 1 AND 10),
  PRIMARY KEY(day,bucket)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON pileheads_waitlist_ip_daily TO pileheads_growth;
CREATE OR REPLACE FUNCTION public.pileheads_claim_waitlist(
  p_email text,p_confirm text,p_unsubscribe text,p_notice text,p_ip_key text,p_suppression boolean
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE
  today date := (now() AT TIME ZONE 'UTC')::date;
  used integer;
BEGIN
  IF p_ip_key IS NOT NULL THEN
    DELETE FROM pileheads_waitlist_ip_daily WHERE day<today-1;
    INSERT INTO pileheads_waitlist_ip_daily(day,bucket,hits) VALUES(today,p_ip_key,1)
      ON CONFLICT(day,bucket) DO UPDATE SET hits=pileheads_waitlist_ip_daily.hits+1
      WHERE pileheads_waitlist_ip_daily.hits<10;
    IF NOT FOUND THEN RETURN 'throttled'; END IF;
  END IF;
  INSERT INTO pileheads_growth_quota(day,kind,hits) VALUES(today,'waitlist',0) ON CONFLICT DO NOTHING;
  -- Serialize the tiny mail reservation section, not the network email send.
  SELECT hits INTO used FROM pileheads_growth_quota WHERE day=today AND kind='waitlist' FOR UPDATE;
  IF used>=80 THEN RETURN 'paused'; END IF;
  IF p_suppression THEN
    IF EXISTS(SELECT 1 FROM pileheads_marketing_suppression WHERE email=p_email) THEN RETURN 'inert'; END IF;
  END IF;
  INSERT INTO pileheads_waitlist(email,confirm_hash,unsubscribe_hash,expires_at,notice_version)
    VALUES(p_email,p_confirm,p_unsubscribe,now()+interval '24 hours',p_notice)
    ON CONFLICT(email) DO UPDATE SET confirm_hash=excluded.confirm_hash,unsubscribe_hash=excluded.unsubscribe_hash,
      requested_at=now(),expires_at=excluded.expires_at,notice_version=excluded.notice_version
    WHERE pileheads_waitlist.confirmed_at IS NULL AND pileheads_waitlist.requested_at<now()-interval '15 minutes';
  IF NOT FOUND THEN RETURN 'inert'; END IF;
  UPDATE pileheads_growth_quota SET hits=hits+1 WHERE day=today AND kind='waitlist';
  RETURN 'claimed';
END;
$$;
REVOKE ALL ON FUNCTION public.pileheads_claim_waitlist(text,text,text,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pileheads_claim_waitlist(text,text,text,text,text,boolean) TO pileheads_growth;
COMMIT;
