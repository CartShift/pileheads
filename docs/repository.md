# PILEHEADS repository maintenance

## Current product

Only PILEHEADS/PILEHEAD is built and tested. The repository is `CartShift/pileheads`. Historical `pilehead` and `stack` paths, public URLs, environment variables and persistence keys are retained where compatibility requires them. Rename separately only after verifying all consumers.

The canonical frontend lives in `apps/web/`. `resources/pilehead/` retains shared rules, artwork, physical-game resources and the isolated Endgame Lab; `vercel-static/` is generated and ignored.

## Workflow

- Use Node.js 24 and run `npm test`; this discovers all `tests/pilehead-*.cjs` tests.
- Run `npm run build` for the PILEHEADS deployment.
- `npm run simulate -- 120 4 20261113` runs diagnostics (games, players, seed), not proof of human fun or fairness.
- Keep `PILEHEAD_DATABASE_URL` only in the secure Vercel environment.
- Make behavior changes in PRs; validate source tests, actual mobile UI and live two-device games.

## Compatibility

The retired `/pilehead/index.html` URL redirects to `/play`, retaining query parameters. The Next homepage is served at `/`. Printable pages, `/api/pilehead`, the authoritative database and room protocol remain. Classic local saves and browser credentials are not automatically migrated into the React client.

SPARK/TILT prototypes, the Sites/D1 Worker and original simulation hub have been retired from the active source tree. Historical content is still accessible through Git history. Do not restore the old backends into the PILEHEADS deployment.

The raster sheet `stack-sheet.webp` and back `stack-back.webp` are active production assets, not generated garbage. `deck-art.js` supplies active semantics/compatibility; `deck-raster.js` provides visible sprites. Do not delete either layer without replacing every consumer and adjusting its tests.

## Source and generated boundaries

- `packages/game-engine/` is the canonical engine. The checked-in `resources/pilehead/engine.js` is a generated compatibility bundle; keep its parity check until all consumers are migrated.
- `resources/pilehead/` is **not disposable**: it contains maintained printable resources, lab code, sound and card art. Only the root `dist/` build-output path is ignored; the resources directory is versioned.
- `apps/web/out/`, `vercel-static/`, Next caches, generated public card assets, PWA icons and Pile City derivatives are local build outputs. The exact ignore rules intentionally preserve checked-in source assets and SVGs.
- `server/` contains commerce and marketing runtime modules. `scripts/` still includes remaining runtime modules consumed by API handlers, not just development tools. See its [map](../scripts/README.md).
- `db/` contains SQL with deployment and access-role dependencies. Do not reorder or rename these files without checking all workflows and runbooks.

## Hygiene workflow

Run `npm run repo:audit` from a checkout for a read-only inventory of tracked paths and identical Git blobs. Duplicate paths can be compatibility aliases or required inputs to production-art import scripts; the report does not authorize removal. Keep active PR branches, confirm ancestry or merged PR status before deleting old branches, and never force-push shared history as housekeeping.

See the [modernization plan](REPOSITORY-MODERNIZATION.md) for staged structural work and release gates.
