-- Run with psql -v ON_ERROR_STOP=1 against a disposable pileheads_scale_* DB
-- after room-schema-development.sql and experiments/room-admission-budget.sql.
-- Test data and policy changes are rolled back. Not a production script.
BEGIN;
DO $$
BEGIN
 IF current_database() !~ '^pileheads_scale_[a-z0-9_]+$' THEN
  RAISE EXCEPTION 'disposable database required';
 END IF;
 UPDATE public.pileheads_scale_admission SET paused=false,daily_limit=1,
   bucket_day=timezone('UTC',statement_timestamp())::date,admitted=0;
 INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('ABCDE234',2,'lobby','{}');
 BEGIN
  INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('ABCDE235',2,'lobby','{}');
  RAISE EXCEPTION 'limit bypassed';
 EXCEPTION WHEN SQLSTATE 'PHL01' THEN NULL;
 END;
 IF (SELECT admitted FROM public.pileheads_scale_admission WHERE singleton)<>1 THEN RAISE EXCEPTION 'unexpected counter'; END IF;
 UPDATE public.pileheads_scale_admission SET paused=true;
 UPDATE public.pilehead_rooms SET revision=revision+1 WHERE code='ABCDE234';
 IF (SELECT revision FROM public.pilehead_rooms WHERE code='ABCDE234')<>1 THEN RAISE EXCEPTION 'existing room blocked'; END IF;
 BEGIN
  INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('ABCDE236',2,'lobby','{}');
  RAISE EXCEPTION 'pause bypassed';
 EXCEPTION WHEN SQLSTATE 'PHL01' THEN NULL;
 END;
 UPDATE public.pileheads_scale_admission SET paused=false,daily_limit=2,bucket_day=timezone('UTC',statement_timestamp())::date-1;
 BEGIN
  INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('ABCDE237',2,'lobby','{}');
  RAISE EXCEPTION USING ERRCODE='PHL02',MESSAGE='simulate rollback';
 EXCEPTION WHEN SQLSTATE 'PHL02' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.pilehead_rooms WHERE code='ABCDE237') THEN RAISE EXCEPTION 'rollback failed'; END IF;
 IF (SELECT bucket_day FROM public.pileheads_scale_admission WHERE singleton)<>timezone('UTC',statement_timestamp())::date-1 THEN RAISE EXCEPTION 'counter rollback failed'; END IF;
 INSERT INTO public.pilehead_rooms(code,capacity,status,state) VALUES('ABCDE238',2,'lobby','{}');
 IF (SELECT admitted FROM public.pileheads_scale_admission WHERE singleton)<>1 THEN RAISE EXCEPTION 'day rollover failed'; END IF;
END $$;
ROLLBACK;
