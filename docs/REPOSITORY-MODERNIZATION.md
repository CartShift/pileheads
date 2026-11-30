# Repository modernization

Status: initial hygiene and navigation pass; structural changes are gated on dependency verification. Baseline: 553 tracked files, at least 200 branches, 11 open PRs at the time of review (2026-11-30).

| Area | Next action | Safety gate |
| --- | --- | --- |
| Source tree | Move maintained legacy browser resources out of the misleading dist name, separating generated engine artifacts | Update every consumer, preserve published /pilehead URLs and verify parity, build and print/lab routes |
| Runtime | Separate server modules from developer scripts, retaining compatibility entry points where needed | Inspect API imports, Render/Vercel entry points and tests; validate HTTP, WebSocket, auth and privacy |
| Assets | Audit image usage and consolidate byte-identical aliases or generate them during build; consider native WebP instead of base64 source | Preserve art import checksums, public URLs, dimensions, image quality and original sources |
| Tests | Categorize deterministic, integration, browser and PostgreSQL tests | Preserve discovery, exact check names and coverage; do not rename a test out of execution |
| Documentation | Use the navigation index; consolidate or archive superseded plans after reviewing references | Preserve deep links, active release gates and historical evidence |
| Git | Enumerate all branches and open PR heads, then prune only proven merged branches | No deletion of unique work, protected branches or active PR heads; no history rewrite |
| CI | Compare actual provider usage and remove only obsolete configs | Confirm Render fallback status and all required checks; reuse the current CI |
| Code | Audit unused exports/dependencies and large components, starting with game-table.tsx | No speculative deletion; dynamic imports, API routes and event-driven paths require explicit verification |
| Public presentation | Verify authentic screenshots, repository description/topics/social preview and rights policy | Owner-approved rights; no invented product features or release claims |

Coordinate structural moves with open feature PRs to avoid merge conflicts. One consolidated change set per dependency-safe phase, one appropriate acceptance run per final head. No production merge or deployment claim until its actual checks pass.

## Follow-up audit (2026-11-30)

- Ran the repository inventory on a Node 24 checkout of a475bcc76767ce3746ded965340dafbfc8aa9b67: 560 tracked entries, three identical-blob groups and zero tracked generated-output candidates.
- Searched all tracked text for candidate asset basenames and family stems, inspected dynamic universe illustration references, and reviewed changed-file patches of 11 other open PRs. Retired nine unused old public captures/illustrations and one unused base64 reference atlas (758,493 bytes of checkout paths); their originals remain in Git history. Current RC3 gameplay captures, active universe images, responsive assets, production art import inputs and compatibility aliases remain unchanged. Old externally bookmarked asset URLs are not guaranteed to survive this cleanup.
- Updated the marketing capture helper for the single official deck; no longer selects a removed deck-style control. Its syntax is checkable independently; browser execution is still required.
- Enumerated 44 remote refs whose commits are ancestors of main, including main itself. No branch deleted: remote write/delete capability was not available, and refs need a final protected/open-PR/lease check before pruning. Squash-merged branches need independent proof.
- Prior PR head fast checks, dependency audits, secret scanning and integrated build/core passed. Full browser acceptance failed at the existing guided-practice coach opening-move assertion (run 46327582131). This is outside the deleted artwork paths; coordinate its correction with the active player-journey PR rather than weakening the assertion. Recheck final head before merging.
