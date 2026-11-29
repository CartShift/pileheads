-- EXPERIMENT ONLY: disposable local database named pileheads_scale_*.
-- Do not apply to Neon, previews or production. Not an automatic migration.
BEGIN;
DO $$
BEGIN
 IF current_database() !~ '^pileheads_scale_[a-z0-9_]+$' THEN
  RAISE EXCEPTION 'room event experiment requires a disposable pileheads_scale_* database';
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.pileheads_scale_room_notify()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  PERFORM pg_notify('pileheads_room_changed',OLD.code::text);
  RETURN OLD;
 ELSIF TG_OP='INSERT' THEN
  PERFORM pg_notify('pileheads_room_changed',NEW.code::text);
 ELSIF OLD.revision IS DISTINCT FROM NEW.revision
    OR OLD.expires_at IS DISTINCT FROM NEW.expires_at
    OR (OLD.state->'reactionEvents') IS DISTINCT FROM (NEW.state->'reactionEvents') THEN
  PERFORM pg_notify('pileheads_room_changed',NEW.code::text);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pileheads_scale_room_notify ON public.pilehead_rooms;
CREATE TRIGGER pileheads_scale_room_notify
AFTER INSERT OR UPDATE OF revision,state,expires_at OR DELETE ON public.pilehead_rooms
FOR EACH ROW EXECUTE FUNCTION public.pileheads_scale_room_notify();
COMMIT;
