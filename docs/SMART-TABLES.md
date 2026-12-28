# Quick Play tables: people first, AI company always

Status: implemented, **default off**. Nothing changes for players until the migration is applied and `smart_tables` is switched on. Private rooms, solo play, drills, tournaments and the older ready-check queue are unchanged.

## What a player gets

Quick Play seats a player at once. There is one format: three seats, three rounds, no sign-in. AI characters fill the empty seats, and an arriving person takes an AI seat at a table where people already play. The more people come, the fewer AI seats there are. No second queue is needed for that.

## How it works

- **The tables are the queue.** `quick-join` first looks for a running table with a present person and a free AI seat, closest to all-human first. Only if none exists does it open a new one. Two people arriving together meet, because opening is serialised by a short database lock.
- **One key, one seat.** The browser creates and saves its seat key before the first request. Repeating the request (double tap, lost reply, refresh) returns the same seat. Cancelling a search that already reached the server gives the seat back.
- **The server decides everything.** `scripts/smart-table.cjs` holds pure state transitions. `scripts/ai-opponents.cjs` picks AI moves. The API commits each change with a revision check, so when several browsers ask at once, exactly one wins.
- **No worker.** The state says when the next thing is due. An open browser asks the server to look then (`advance`), and the server ignores early requests. If every browser closes, nothing runs. The table expires with the normal room lifetime.
- **Absence.** If a person misses a turn or their connection is gone, AI covers their seat and the table goes on. "Take back my seat" returns control. After about a minute away, the seat is free for someone else at the next deal. Leaving hands the seat to an AI at once.

| Situation | Time limit |
| --- | --- |
| Arranging cards | 45 s |
| A turn | 30 s |
| Choosing a DUMP target, or answering a DUMP | 20 s |
| Ready for the next round | 25 s |

## The AI crew

Seven characters use the game's existing faces: Deuce and Ollie (Easygoing), Trey, Niner and Blaze (Tricky), Boo and Ohm (Sharp). The roster, lines and styles are in `packages/game-protocol/ai-roster.cjs`; the playing weights are in `scripts/ai-opponents.cjs`.

- `observe()` builds what the seat may see: its own hand, face-up cards, counts and the public pile. Face-down cards are only positions. The test changes hidden cards and requires the same decision.
- Levels come from judgement, noise and mistakes, never from extra information. In the committed test, average points per round (0 to 2) rise with each level.
- Pauses are 0.7 to 4 s, longer for harder choices. SNAP and SLAM can be missed.
- Lines are fixed text chosen by the server after a public event. "Mute opponent reactions" hides them.
- Every AI seat carries an "AI" label at the table, in dialogs and in results. A person covered by AI is shown as "AI covering".

## People and AI stay separate

- A round with any AI seat, or any AI-played turn, is marked `assistedRound`. It creates no history receipt, XP, reward, rivalry or friendship result. An all-human round keeps the existing receipt path.
- The device player card counts finished rounds of every kind, as it already does for bot matches. It is a private collection, not a rank.
- "N people are at the tables" counts live, recently seen human seats only. With nobody there, the page says so.
- AI players are state inside a room. They have no account, member row or profile.
- Growth Dashboard: `pileheads_table_daily` holds one number per UTC day and metric, written in the same statement as the event. People and AI seats have separate metrics. No room, account, name or time of day is stored.

## Decision record

| Decision | Why | Alternative rejected |
| --- | --- | --- |
| Three seats, three rounds, one format | Short waits between turns, readable on a phone, all-human after three arrivals | Choice of size and length: splits a small player base |
| Seat first, match later | Zero waiting; a waiting screen is the cold-start problem itself | Queue with a timeout and then bots |
| Join during a round, taking over the AI's cards and points | A person is seated with other people immediately | Watching until the next round |
| Guests may play, with names from a closed list | Sign-in is a barrier for the first visitor; a closed list needs no name moderation | Free-text names or required accounts |
| Browser-driven ticks | No cost while nobody plays, no new service | Cron, worker or long-running function |
| Heuristic AI on our own server | Explainable, testable, free | LLM or paid API |
| New path beside the old ready-check queue | The old queue stays intact for a later ranked mode | Changing the queue in place |

## Activation (needs the owner's explicit approval)

1. Merge and deploy. The feature stays off, and all code paths check the switch.
2. Run `db/smart-tables-v1.sql` in the Neon SQL editor of the shared player and room database. It needs `player-accounts-v1.sql`, `product-runtime-settings.sql` and `room-access-roles.sql`, which production already uses. It is additive, repeatable and changes no existing row.
3. Read the Quick Play paragraph on `/privacy`. It must match what is switched on.
4. Leave `public_quick_play` off. While `smart_tables` is on, the lobby shows the new tables instead of the older panel.
5. Switch on: `UPDATE pileheads_product_settings SET smart_tables=true WHERE singleton;` The server follows within seconds, an open lobby within about 30 seconds.
6. Check with two real devices: one solo match, one join during a round, one disconnect and return, then the numbers on `/growth`.

## Rollback

- **Off switch:** `UPDATE pileheads_product_settings SET smart_tables=false WHERE singleton;` No new seats are given. Running tables finish normally and the older lobby panel returns.
- **Code:** switch off first and let tables finish (the room lifetime is the upper limit), then revert the commit. Older code does not know how to run these rooms.
- **Database:** nothing needs removing. The columns are nullable and unused when the feature is off.

## Cost

Measured locally on 2026-12-28 with one person at a table for 45 s, using the production query path against PostgreSQL 16:

- One AI or human action: three small statements (load, commit, read members). A solo round is roughly 100 actions, so about 300 statements.
- An open table also uses the existing presence and reaction checks of any online room, a little over one small read a second.
- Closing the browser: zero queries afterwards.
- Room state is about 10 KB and is rewritten on each action, the same as private rooms.
- The lobby status is cached at the edge for 5 s, so many visitors share one count query. A visible lobby asks every 30 s, a hidden one never.

## Limits and what is not verified

- Not yet run on the production database, on real phones or in Safari.
- One person can take two seats at a table with two browsers. There is no rating or prize here, so this is accepted. Ranked play must not reuse this path unchanged.
- Blocks between signed-in players are respected when seating. Reporting and blocking from inside these tables is not built yet; there is no chat, free text or custom name to abuse.
- AI level is measured against other AI and random play, not against real people. Tune `POLICY` after watching real rounds.
- The Cost section excludes Neon and Vercel billing effects, which depend on the plan.

## Tests

`tests/pilehead-ai-opponents.cjs` (fairness, mechanics, levels), `tests/pilehead-smart-table.cjs` (rules of the table), `tests/smart-tables-postgres.cjs` (real SQL, grants, 18 simultaneous arrivals, switch, totals), `tests/stack-quick-tables-browser.cjs` (real browsers).
