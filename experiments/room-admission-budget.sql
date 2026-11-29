-- EXPERIMENT ONLY: disposable local database named pileheads_scale_*.
-- Never apply on Neon, previews or production. This is not an automatic migration.
BEGIN;
DO $$ BEGIN
 IF current_database() !~ '^pileheads_scale_[a-z0-9_]+$' THEN
  RAISE EXCEPTION 'admission experiment requires a disposable pileheads_scale_* database';
 END IF;
END $$;
CREATE TABLE public.pileheads_scale_admission (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 paused boolean NOT NULL DEFAULT false,
 daily_limit integer CHECK (daily_limit BETWEEN 0 AND 1000000),
 bucket_day date NOT NULL DEFAULT (timezone('UTC', now())::date),
 admitted integer NOT NULL DEFAULT 0 CHECK (admitted>=0)
);
INSERT INTO public.pileheads_scale_admission(singleton) VALUES(true);
CREATE FUNCTION public.pileheads_scale_check_admission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE day_utc date := timezone('UTC', statement_timestamp())::date;
BEGIN
 -- One row update serializes room creation across all instances.
 -- No separate network query. The increment rolls back with room creation.
 UPDATE public.pileheads_scale_admission
 SET admitted=CASE WHEN bucket_day=day_utc THEN admitted+1 ELSE 1 END,
     bucket_day=day_utc
 WHERE singleton AND NOT paused
 AND (daily_limit IS NULL OR (CASE WHEN bucket_day=day_utc THEN admitted ELSE 0 END)<daily_limit);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PHL01',MESSAGE='new_rooms_paused'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pileheads_scale_check_admission() FROM PUBLIC;
CREATE TRIGGER pileheads_scale_check_admission BEFORE INSERT ON public.pilehead_rooms
FOR EACH ROW EXECUTE FUNCTION public.pileheads_scale_check_admission();
COMMIT;
