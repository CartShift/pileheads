-- Optional moderation foundation. Apply only after queue/assignment and room roles.
-- No public endpoint, automatic migration or operator decision is enabled.
BEGIN;
CREATE TABLE public.pileheads_match_reports (
 offer_id uuid NOT NULL,
 reporter_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 reported_id uuid NOT NULL REFERENCES public.pileheads_accounts(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(reason IN ('harassment','suspected_cheating','disruptive_play','other')),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',
 PRIMARY KEY(offer_id,reporter_id),
 CHECK(reporter_id<>reported_id),
 CHECK(expires_at>created_at)
);
CREATE INDEX pileheads_match_reports_expiry_idx ON public.pileheads_match_reports(expires_at);
CREATE INDEX pileheads_match_reports_reported_idx ON public.pileheads_match_reports(reported_id);
CREATE INDEX pileheads_match_reports_reporter_idx ON public.pileheads_match_reports(reporter_id);
-- Reports outlive room cleanup but not deletion of either account. No raw chat,
-- game state, seat secrets, free text, or automatic enforcement.
GRANT INSERT ON public.pileheads_match_reports TO pileheads_runtime_access;
GRANT INSERT ON public.pileheads_match_blocks TO pileheads_runtime_access;
COMMIT;
