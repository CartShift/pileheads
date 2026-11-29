-- Optional, apply after room-matchmaking-moderation.sql and room access roles.
BEGIN;
CREATE ROLE pileheads_moderation_review_access NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO pileheads_moderation_review_access;
GRANT SELECT ON public.pileheads_match_reports TO pileheads_moderation_review_access;
GRANT SELECT(offer_id,reporter_id,expires_at),DELETE ON public.pileheads_match_reports TO pileheads_maintenance_access;
COMMIT;
-- Use a separate, securely provisioned reviewer login with only this role.
-- Never grant this role to the web application or public API.
