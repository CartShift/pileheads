# PILEHEADS — Playtest-to-launch execution guide

**Status:** preparation only (2026-11-29). No public promotion, collection activation, paid spend or commercial release authorized by this document.

This guide coordinates existing work, rather than opening a parallel product roadmap. Keep private recruitment plans, budgets, commercial negotiations, participant data and campaign drafts outside this public repository.

## Operating principle

Prove the game before expanding distribution. The browser playtest and the physical prototype are complementary; neither proves demand for the other. Prioritize a complete, enjoyable first round, then voluntary replay, then referral and physical-product interest. Freeze discretionary feature additions during formative sessions unless an observed defect justifies them.

## Stage gates

| Stage | Required action | Exit evidence | Existing owner |
| --- | --- | --- | --- |
| 0 — readiness | Pin production revision; run live smoke and physical two-device acceptance; review operator disclosures and artwork | Current live evidence, critical defects resolved, owner sign-off | #137, #71, PUBLIC-LAUNCH-ACCEPTANCE.md |
| 1 — formative | Observe 10–20 consenting adults, including newcomers to shedding games; test physical prototype separately | Aggregate completed rounds, unassisted comprehension, actual voluntary replays, prioritized findings | #137, #139, LAUNCH-PLAYTEST-READINESS.md |
| 2 — limited organic pilot | Use approved channel-specific invitations and public play link only after stage 0–1 approval | Initial learning milestone of 100 first-game completers, known measurement coverage, defect review | #137, #138, #238 |
| 3 — commercial pilot | Validate physical sample, supplier quotes, costs, stock, price, shipping, seller obligations and checkout | Approved legal/operational gates, real transactions and positive contribution after variable costs | #172 |
| 4 — expansion | Repeat successful acquisition and distribution experiments | Repeatable acquisition, repeat purchases/orders where relevant, sustainable contribution | Operator decision |

These are learning milestones, not forecasts or authorization. A failed stage triggers a bounded correction and a new test, not automatic progression. Digital public access and commerce are separate approvals.

## Week-one runbook

- [ ] Re-pin serving SHA and smoke /, /play, /deck, rules, room creation/join and rematch. Record run and rollback target in the existing acceptance ledger.
- [ ] Run manual sessions A and B in [LAUNCH-PLAYTEST-READINESS.md](LAUNCH-PLAYTEST-READINESS.md) and [GE09 physical acceptance](GE09-PHYSICAL-ACCEPTANCE.md). Record failures in the existing issue rather than creating duplicate work.
- [ ] Prepare one printable original-deck prototype and current rules; verify fronts, backs, legibility, counts and physical handling against the canonical rules.
- [ ] Invite a small consenting adult cohort privately. Observe the first five independently without coaching; note any assistance and distinguish digital from physical.
- [ ] Use existing voluntary report export and local aggregation where applicable; no production collection required for this formative stage.
- [ ] Review the first results before the next wave. Fix P0 first; prioritize recurrent comprehension, game balance and touch friction over cosmetic additions.
- [ ] Prepare approved assets and channel-specific messaging privately using [SEO-DISTRIBUTION-KIT.md](SEO-DISTRIBUTION-KIT.md). Do not publish, list or contact external audiences until owner approval and the applicable release gates pass.

## Measurement and review

Use the existing [measurement contract](LAUNCH-PLAYTEST-READINESS.md), [local report aggregation](PLAYTEST-REPORT-AGGREGATION.md) and [consented funnel](GROWTH-SESSION-FUNNEL.md).

| Metric | Definition / guardrail |
| --- | --- |
| First-game completion | Observed first-round completers / starters with observable outcomes; report missing outcomes separately |
| Unassisted completion | First-time starters who complete without coaching / starters with observed assistance and completion status |
| Voluntary rematch | First-round completers who actually choose another round / completers with observable rematch opportunity |
| Invite entry | Successful room joins among observed invite-entry sessions; not person-level referral conversion |
| Repeat play over days | Report unavailable unless an approved lawful method can actually observe eligible return cohorts |
| Physical interest | Explicit voluntary interest at stated test price; not a sale or a reservation |

Separate actual observed behavior from stated intent. Opted-in browser sessions are not unique people; voluntary reports cannot estimate whole-population behavior. Do not mix local bots and human multiplayer observations or treat missing data as zero. Keep individual notes and consent records private. No analytics, waitlist or payment flag may be enabled simply because this guide exists.

At each weekly review, record the accepted build, sample and observation counts, denominators, missing outcomes, defects, top three findings, next experiment and explicit go/iterate/hold decision. The owner approves any change of scope or spend.

## Scope boundary

Reuse #137 (launch gate), #138 (measurement), #139 (first-time journey), #238 (SEO) and #172 (commerce). Native apps, paid acquisition, new decks, global ranked systems and new monetization features are not playtest prerequisites. No additional services or paid infrastructure by default.


## Acceptance evidence (2026-11-29)

- Production alias at initial inspection served `24b9bb88`; fast CI and security baseline passed for that SHA. Live GETs returned 200 for six public indexable routes, legal pages, profile, Quick Play, print kit, sitemap, robots, PWA manifest/icons, social image and room health; a nonexistent route returned 404. These checks do not execute gameplay or certify legal compliance.
- Live matchmaking status returned unavailable; [#255](https://github.com/CartShift/pileheads/pull/255) clarifies the limited preview and makes the check secondary to bot practice and private play. The exact candidate `ae4f7df5` passed [fast](https://github.com/CartShift/pileheads/actions/runs/46220617834), [security](https://github.com/CartShift/pileheads/actions/runs/46220617893) and [full acceptance](https://github.com/CartShift/pileheads/actions/runs/46220617839). Browser logs cover responsive 2–5 seats, 320px and landscape, large hands, guided first move, SNAP/SLAM/Counter DUMP drills, private hands, reconnect, mixed human/bot rooms, tournament withdrawal/rematch behavior, consent and local report export. This is automated acceptance, not physical-device proof.
- #255 merged as `96b07812fe0de5fc2675ca4082c0a42bbfca3cc5`; re-pin actual production alias and rerun live smoke for the merged release before signing off. Screenshots were generated by CI, not visually inspected in this review.
- Reports, waitlist and first-party funnel were disabled at initial live status inspection. Keep them disabled until their independent approvals; the local optional report and manual observations suffice for formative sessions.
- Open: exact deployed post-merge revision, live disposable-room smoke, independent real Android/iOS device acceptance, unfamiliar-player results and operator approval. Do not equate any of these with green CI.

## 2026-11-30 launch readiness follow-up
Vercel's production alias was independently resolved to READY deployment `dpl_HHVV7Lw7WReava9e5oomWrXJWGYo`, main `7c9193116ad885d1f7b9ff449c423b8201e8fc14` (Arena/Pile City refinements and fair local SNAP timing). Main fast/security checks passed; this confirms deployment metadata, not human gameplay. The gameplay analytics work from #257 is ported to that baseline, preserving the admin OAuth return, current invite links and existing marketing consent scope. Production gameplay measurement remains disabled pending explicit approval and actual tag/privacy acceptance. First-party funnel and voluntary local report now include explicitly initiated one-click games after their respective opt-ins; no retroactive starts on resume. Reuse existing browser scenarios to cover the quick-start path. The current PWA source-controlled Vercel release command enables installation and optional offline bots (see #221); real-device evidence is still required. Do not treat this follow-up as activation of accounts, matchmaking, growth or commerce. Physical Android/iOS, live two-device gameplay, current release smoke, GA4 receipt, first-time player study and owner operational/legal approval remain open.
