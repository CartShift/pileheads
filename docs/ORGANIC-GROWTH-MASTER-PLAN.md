# PILEHEADS — Organic Growth Master Plan

Date: 2026-12-01. Execution layer of [SEO Foundation](SEO-IMPLEMENTATION-PLAN.md) and [SEO Operations](SEO-OPERATIONS.md). Preserve the game-first experience, public launch gates, zero additional recurring cost target and existing consent boundaries. No new service, checkout activation, outreach, or automated content farm is authorized by this plan.

## Outcome and measurement

North star: first completed real rounds by new organic-acquired players, once the denominator and attribution are demonstrably available. Today use GSC nonbrand clicks, consented GA4 landing and play-CTA counts, and separately opted-in first-start/completion counts as distinct proxies, not joined users. Do not infer completion attribution from CTA counts. No private room IDs, emails, card contents, query strings, fingerprinting or cross-system identifier joins. New coarse organic attribution requires a reviewed data contract, notice, retention, opt-in and tests. Do not fabricate UTMs for search.

## Evidence and gap register

Main source baseline 0066380223c7b778661c54cdb2d62439eddc7b67. Existing static Next export, canonical metadata registry, WebSite/VideoGame schema, robots and generated sitemap are strong foundations. The committed sitemap was stale against the registry (/shop); generation already occurs at build, so this is not proof of a live omission. Public guide measurement was excluded. Domain verification in Vercel is not GSC verification. Production crawl, Lighthouse, Search Console, volumes, backlinks and demand remain unverified.

## Priority backlog

| ID | Priority | Deliverable | Acceptance / dependency |
|---|---|---|---|
| OG-01 | P0 | Live baseline & GSC | Run existing SEO smoke on serving SHA, verify HTTPS/host/404/robots/sitemap/canonicals and GSC ownership; submit sitemap, inspect URLs. Operator DNS token only if needed. |
| OG-02 | P0 | Search landing improvements | Registry metadata and committed sitemap match generated artifact; preserve brand hero. Existing static SEO checks pass. |
| OG-03 | P0 | Guide measurement | Explicit GA4 consent only; add static strategy/comparison/rules URLs, sanitized paths; excluded private, play, admin, checkout and shop routes remain excluded. Existing aggregate and funnel behavior unchanged. |
| OG-04 | P1 | First acquisition guide | Traditional Shithead/Palace rules with source, distinct intent from comparison, clear original-game CTA, crawlable inbound links, mobile review. |
| OG-05 | P1 | Keyword & SERP map | Collect query, country, intent, actual results, competition proxies and GSC data. Record unknown volume. Validate overlap before publishing. |
| OG-06 | P1 | Next acquisition slice | Expand existing comparison first; consider strategy and games-like-Shithead guide only with distinct value; truthful play-with-friends page if supported. |
| OG-07 | P1 | Mobile performance | Record comparable cold lab runs and available CrUX; fix measured bottleneck, retain responsive art and motion preference; no speculative infrastructure changes. |
| OG-08 | P1 | Search-to-round attribution | Review existing growth schema and consent; assess coarse search-origin classification and eligible session linkage, no raw URLs or GA identifiers. Define and test before activation. |
| OG-09 | P1 | Product-led growth | Audit existing invite/result share and rematch flows before adding features; improve preview and working links. Prototype daily puzzle with actual engine states and validated solutions; do not generate indexable duplicate daily pages. |
| OG-10 | P1 | Distribution kit | Fact sheet, real images, gameplay clip, rules and contact route. Verify community eligibility and platform terms; request operator approval before public posting or outreach. |
| OG-11 | P2 | German discovery | Review measured country/query evidence; translate useful guides and gameplay entry coherently, with reciprocal hreflang, no auto redirects. Hebrew and other locales follow actual demand. |
| OG-12 | P2 | Physical discovery | Keep /deck and /shop truthful and distinct. Merchant Center, Product/Offer schema and purchase CTAs only after issue #172 gates. |
| OG-13 | P1 | Weekly optimization | Compare equal periods; record GSC clicks/impressions, GA consent coverage, CTA and separate first-party completion counts. Select one improvement per cycle. |

## Initial intent map

| Intent | Destination | Decision |
|---|---|---|
| PILEHEADS / free online game for friends | / and /play | Improve metadata; existing actual game |
| Shithead card game rules / Palace rules | /guides/shithead-card-game-rules | Candidate standalone traditional rules answer |
| Shithead alternative / PILEHEADS differences | /guides/shithead-vs-pileheads | Existing distinct comparison |
| PILEHEADS rules and tactics | /how-to-play and /strategy | Existing; keep linked and accurate |
| Shithead online | Existing comparison or guide CTA | Do not promise classic simulator; validate intent before separate page |
| Games like Shithead | Candidate curated guide | Defer until useful original comparisons |
| Two-player, travel, party games | Candidate guide or existing page | Defer until demand and unique content justify it |
| Buy PILEHEADS deck | /shop and /deck | Prelaunch; no invented offer |

Keyword demand and difficulty are hypotheses, not measured forecasts. Research references: [Pagat](https://www.pagat.com/beating/shithead.html), [Shithead.app](https://shithead.app/rules), [Shithead.eu](https://www.shithead.eu/variants), [Joker Palace](https://jokerpalace.com/). Never imply affiliation or that the original PILEHEADS game is a traditional simulator.

## Operating cadence

Week 1: baseline, first content slice, consent-safe measurement and static verification. Weeks 2–3: keyword validation, high-intent content, invite/share audit, measured mobile improvements. Week 4: media kit and approved distribution tests if public release gates are satisfied. Months 2–3: use 28-day evidence to optimize, localize, and assess daily challenge. These are planning windows, not traffic promises. No paid tooling until data justifies cost.

## Reporting template

Period, serving SHA, GSC eligible/indexed URLs, branded/nonbrand clicks/impressions, top query-page pairs, CTR, consented organic landing sessions and CTA counts, separately opted-in first starts/completions, referrals and confirmed deck interest. Mark missing data unavailable, not zero. Identify one hypothesis, change, owner and next comparison window.

## Distribution and conversion slice

See [Organic distribution playbook](ORGANIC-DISTRIBUTION.md) for verified platform references, source-grounded copy and launch gates. Add a focused /play-with-friends page based on actual lobby controls and /press with public assets. These are acquisition candidates, not evidence of traffic or public launch acceptance.

## December 1 implementation slice

OG-02/03/04: candidate source changes only. OG-01/05/07/08 remain open. No production, indexing or traffic success is implied. Rollback by reverting the PR; retain previous canonical paths, never disable sitewide crawl. Existing test and release criteria apply.
