# Multiplayer business strategy and operating plan

Status: proposed business defaults, 2026-11-30. Companion to MULTIPLAYER-MASTER-PLAN.md, not a second technical roadmap. No production activation, expenditure or collection authorization.

## Thesis and positioning
A social card game with an original personality and recurring friend rivalries. Physical decks introduce groups; frictionless browser invitations activate them; rematches, cumulative standings and scheduled events retain them. Sell optional host convenience and expression, never competitive advantage. Do not market the game as a casino or promise prizes. Initial language English; Berlin/international card-game groups and existing Shithead players are hypotheses, not validated segments.

## Current baseline and parallel work
Main contains private human/bot rooms, cumulative scoring, 3/5/10-round tournaments, rematch consent, result sharing, friends/progression foundations and a restricted public queue. See PUBLIC-LAUNCH-ACCEPTANCE.md, PRIVATE-TABLE-STANDINGS.md, PLAYER-FRIENDS.md and PRODUCT-RUNTIME-SETTINGS.md. Code presence is not live activation.
- PR #274 merged on main and owns public human queue rollout, safety, moderation and kill switch; do not duplicate or weaken verified-account requirement for strangers.
- PR #273 owns play journey, friction and fallback; #270 and #268 overlap.
- PR #271 owns consented gameplay lifecycle; #272 merged on main and owns proposed regional aggregate measurement; #257 overlaps.
- Existing commerce and marketing paths are separate, gated; no new payment or email integrations in this plan.
- Existing private table history expires; a durable club is not implemented merely by retaining a room code.

## Product and liquidity
One public casual two-human queue initially. Private friend tables retain 2–5 seats and opt-in labeled bots. Keep private guest invite friction low; public queue requires existing verified account and safety acceptance. After a provisional 20–30 seconds offer a clearly separate practice or friend-room action, not undisclosed bot matching or an automatic queue join. Cancel ticket explicitly before switching; do not abandon assigned opponent. Measure actual wait including unmatched/cancelled attempts separately from successful wait. No fake live counts. Add ranked queue only when existing casual queue is healthy at peak and off-peak and competition integrity is tested. Public moderation, report/block, deadlines and recovery are P0, not deferred.

## First 30 days (proposed, starts after technical release gate)
| Window | Action | Evidence |
| --- | --- | --- |
| Week 1 | Recruit 10–20 consenting adults outside developer household; play 2 physical-device sessions; observe first play, invite, rematch, reconnect and safety. | Manual non-identifying tally, issue references, completion denominators; fix blockers. |
| Week 2 | Run one free hosted game night, proposed Sunday 20:00 Berlin time; ask existing card-game groups permission before promotion. Host private rooms first; public queue only if release authorized. | Attendance, completed human games, voluntary repeat play and feedback. |
| Week 3 | Repeat with another independent cohort; test invitation copy and result share, one change at a time; use existing approved attribution categories. | Cohort counts, channel cost, qualified activation; no causal claim from uncontrolled comparisons. |
| Week 4 | Repeat event with a volunteer host and observe whether groups organize another session without founder prompting. Review price interest with voluntary anonymous survey, not checkout. | Weekly scorecard, blockers, go/hold decision. |

No ads, paid prizes, automated unsolicited messages, paid services or new infrastructure in pilot. Proposed owner time budget 4–6 hours per week; if exceeded, narrow channels rather than automate unvalidated campaigns. Do not expose participant identities or private room links in the public repo. Publish only approved branded content and never imply fictitious players.

## Scorecard and gates
North star: unique human players completing at least one valid round with another human in a complete UTC week; distinguish all-human, mixed and solo. Count a human once, exclude abandoned/invalid rounds. A round is not a tournament. Existing consented session funnel cannot measure this or cross-day retention; do not silently substitute sessions, IPs, browser fingerprinting, GA4 totals or anonymous aggregate counts. Use manual aggregate pilot observations where coverage is known or an independently approved minimized first-party measurement purpose. Record cohort, source, consent/coverage, time window and exclusions privately; never attach raw IDs. No new collection in this PR.

Run node scripts/multiplayer-business-scorecard.cjs /private/path/week.json. Input is aggregate counts only, null for missing. Separate consented or observed populations rather than joining them. A completed weekly window is Monday 00:00 UTC to Monday 00:00 UTC. Retention cohorts use matured first-human-completion cohorts: D7 is a second human completion on calendar day 7 UTC, not any activity within seven days; denominator only cohorts with a full observation window and same identity/coverage. Rematch counts use completed eligible rounds and an actual next round by the same table, not a button click. Unique weekly players may be unavailable even when round metrics exist. Invitation conversion is joined invite-entry sessions / observed invite-entry sessions, not invitations received. Matchmaking successful wait p50/p90 excludes unmatched attempts; report match rate alongside. A failed round is a terminal technical failure, not a normal withdrawal; technical reliability denominator is resolved human rounds only, report unresolved separately. Never silently treat missing counts as zero. Targets are planning hypotheses, not industry benchmarks.

| Gate | Provisional condition |
| --- | --- |
| Technical pilot | Manual real-device acceptance, reviewed privacy, authorized runtime flags, moderation operator and rollback rehearsed; no unresolved critical bug. |
| Community expansion | >=100 observed starts, >=80% completion, >=40% same-table rematch across eligible completions, >=15% D7 on >=50 matured players, >=99% reliability; all over two consecutive measured weeks before scaling. |
| Public liquidity expansion | >=100 resolved queue attempts, >=80% human matches, successful wait p50 <=30s and p90 <=90s; evaluate peak/off-peak separately. No additional queue until supported. |
| Paid acquisition | Above gates plus observed cost per activated human player and positive conservative incremental contribution after fees/support; capped separate approved experiment. |
| Monetization test | Repeat voluntary play, at least 20 independent price interviews or survey responses, approved seller/legal/tax/payment conditions; test willingness first, not an automatic launch. |

Numbers are working thresholds. Do not interpret small samples as proof. Use the same gate definitions for two independent weeks; scorecard evaluates one week only and cannot authorize rollout. Hold expansion if measurement is missing; keep ordinary private play available where safe.

## Community and monetization backlog
P0: coordinate existing PRs, two-device acceptance, trustworthy analytics and manual operator playbook; quick join, safe cancellation, invite/guest flow and rematch acceptance. P1 after evidence: reusable private clubs with consented membership, owner transfer/removal, optional invite rotation, separate durable season standings and deletion; weekly community event landing and RSVP only if actual schedule approved; friend re-invite, voluntary share cards, founding badge. Start with a manually hosted event rather than building brackets. No notifications without explicit opt-in. P2: public ranked only after liquidity and anti-abuse gates; host-paid custom private club options, cosmetics, expanded stats. Keep core online play, accessibility, reporting and blocks free. No paid random packs, pay-to-win, forced streaks, real-money competition or ads mid-round.

Pricing hypotheses: EUR 3.99/month, 29.99/year (model monthly and annual separately), cosmetics EUR 1.99–5.99, physical EUR 14.99 subject to approved costs. A host entitlement can benefit guests but should not grant stronger cards, priority public matchmaking or safety advantages. Start with one offer after actual demand; no simultaneous pass/subscription experiments. For real sales, reconcile gross tax-inclusive receipts, refunds, VAT, payment fees, incremental hosting/support, acquisition and fulfillment separately. No margin claims from gross revenue. Measure paid conversion from eligible offer viewers and active-paying subscribers / MAU separately. Do not collect money before seller approval. Physical QR can lead to free play; do not promise bundled digital rights until redemption and obligations are approved.

## Operating ownership
Founder runs weekly cohort review and event; technical roadmap owns reliability; operator owns reports/blocks and privacy; commerce requires separate seller approval. Before each release record exact SHA, checks, live acceptance, rollback target and outstanding gates. Weekly private scorecard records date, coverage, mode, evidence and next experiment. Stop a rollout for critical reliability/security/moderation problems; use existing switches and preserve private play. No scheduled tasks, database migrations, additional paid plans, or product settings changed here.

## Practical operating tools
- [Game Night pilot playbook](MULTIPLAYER-COMMUNITY-PILOT.md): participant recruitment, facilitator checklist, opt-in measurement, experiment log, incident response and owner review. No event has been scheduled or advertised.
- Run `node scripts/multiplayer-business-scorecard.cjs first.json second.json` for two consecutive complete UTC weeks with comparable coverage. It checks consistency only; independent release and safety decisions remain mandatory.
- Run `node scripts/multiplayer-unit-economics.cjs examples/multiplayer-unit-economics.json` to explore hypothetical tax-inclusive subscription and cosmetic revenue, payment fees, support, infrastructure, CAC and break-even. Annual receipts are amortized for comparison, not a cash-flow forecast. The illustrative tax/fees are assumptions, not a legal or processor quote.
