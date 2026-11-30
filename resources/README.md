# Browser resources and simulation fixtures

This versioned directory replaces the historical root `dist/` source directory. It is not a disposable build output.

- `pilehead/`: maintained printable pages, gallery, Endgame Lab, compatibility JavaScript/CSS, card artwork and audio.
- `pilehead/engine.js`: generated compatibility bundle; edit `packages/game-engine/`, then run `npm run sync:engine` and `npm run check:engine`.
- `pilehead-sim-core.js`: deterministic simulation harness.
- `pilehead-simulation-results.json`: committed historical simulation baseline, not a live metric.

The shared-assets build publishes only its explicit allowlist into `vercel-static/pilehead/`. The public `/pilehead/` URLs and asset names are unchanged. The Next build writes its generated outputs to ignored paths. Production art import scripts and tests use this directory as their source.

Historical Git commits and design documents may refer to `dist/`; preserve that name when reading old Git objects. See [repository maintenance](../docs/repository.md) and [architecture](../docs/ARCHITECTURE.md).
