# Growth event and purpose registry

Existing sources remain authoritative. Names in the planning policy are internal vocabulary, not a new tracking API.

| Signal | Current source | Meaning / limit |
| --- | --- | --- |
| play_opened, first_started, first_completed, rematch_started | db/growth-v2-funnel.sql | Opted-in temporary session flags; not unique people or cross-day activity |
| invite_copied, room_joined, result_shared | same | Observed client signals, not delivered referral or acquisition proof |
| waitlist_confirmed | pileheads_waitlist.confirmed_at | Verified deck updates only; never general lifecycle consent |
| waitlist_removed | existing token removal | Removal, not proof of consent to store additional history |
| voluntary report | growth-v1 | Self-selected feedback, not behavioral tracking |
| campaign_approved | proposed operator command | Server-authenticated approval of immutable campaign content |
| deck_available | proposed commerce readiness | True availability after release gate, not a prototype |
| lifecycle_opt_in, account_activity | deferred | Separate approved purpose and reliable identity required |

Only fixed, non-personal event categories and approved attribution values belong in aggregate analytics. Never forward emails, auth/session/room tokens, private URLs, card hands or arbitrary event payloads to GA4 or social providers. Existing consented session data must not be joined to waitlist addresses or accounts. Keep local UX independent of marketing permissions. No new collection in this slice.

The policy module evaluates a proposed deck-update campaign using boolean eligibility facts. It is not authoritative consent storage, a job scheduler, provider adapter or permission to send. A future server worker must obtain fresh facts from approved authoritative sources and enforce atomic quotas/idempotency at dispatch.

Invitation links now use player_share/referral/playtest. The existing invite_copied flag means a successful explicit copy or native share action; it does not mean delivered invitations. Incoming invite entry and room join remain separate observations. Do not join the room code, sender, or recipient to session attribution. Creative references and experiment plans are operator-only records, not player event properties.
