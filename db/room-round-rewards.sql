-- Apply only after room-player-progression.sql in the shared room/account DB.
-- Receipt lifetime follows private history; no backfill or new lifetime record.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pileheads_round_rewards (
 room_instance_id uuid NOT NULL,
 round_no integer NOT NULL,
 account_id uuid NOT NULL,
 total_xp bigint NOT NULL CHECK(total_xp>=10 AND total_xp<=9007199254740990 AND total_xp%10=0),
 PRIMARY KEY(room_instance_id,round_no,account_id),
 FOREIGN KEY(room_instance_id,round_no,account_id) REFERENCES public.pileheads_player_rounds(room_instance_id,round_no,account_id) ON DELETE CASCADE
);
GRANT SELECT,INSERT ON public.pileheads_round_rewards TO pileheads_runtime_access;
COMMIT;
