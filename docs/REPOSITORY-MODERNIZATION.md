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
