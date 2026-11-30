-- Optional pilot; apply as schema owner to staging first.
-- Notifications are delivered after commit, not before.
BEGIN;
CREATE OR REPLACE FUNCTION public.pilehead_notify_room_change_v1()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
 IF NEW.revision IS DISTINCT FROM OLD.revision
    OR (NEW.state->'reactionEvents') IS DISTINCT FROM (OLD.state->'reactionEvents') THEN
   PERFORM pg_notify('pilehead_room_changed_v1', NEW.code::text);
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS pilehead_room_notify_v1 ON public.pilehead_rooms;
CREATE TRIGGER pilehead_room_notify_v1
AFTER UPDATE OF revision, state ON public.pilehead_rooms
FOR EACH ROW EXECUTE FUNCTION public.pilehead_notify_room_change_v1();
COMMIT;
-- Rollback: DROP TRIGGER pilehead_room_notify_v1 ON public.pilehead_rooms;
-- DROP FUNCTION public.pilehead_notify_room_change_v1();
