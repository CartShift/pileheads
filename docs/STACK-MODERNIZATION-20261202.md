# Stack modernization: December 2026

Baseline: c4c90da9bf3e136bcdf777c349a4d2a22eaf22f6. Production remains on the existing locked dependencies until candidate validation passes.

## Findings

- Next.js 16.4.6 and locked React 19.3.1 are current at audit time. Keep the static export and authoritative WebSocket service.
- The existing scene director already uses native View Transitions on bounded public routes and WAAPI for committed-route fallback. Do not layer React/Motion snapshot owners over it. Active tables, invitations, reduced motion and input timing are invariants.
- The scene director now caches the motion preference during a committed scene and cancels decorative work when the document becomes hidden; preference events still update it. Native navigation remains available and hidden documents do not start a new snapshot.
- TypeScript 7 changes the compiler API. Next.js integration reports indicate possible build incompatibilities; retain the working compiler until a candidate proves typecheck and static export.
- Existing PR #309 covers layout shift and lobby art optimization. Do not duplicate its changes.

## Reproducible candidate upgrades

Run on a clean dedicated branch with Node 24 or 26 and npm registry access. The script prints exact commands unless --apply is passed. It writes real npm-resolved manifests and lockfiles together, restoring both on failure. Commit each accepted candidate before running the next group. Do not edit integrity hashes or merge manifest-only updates.

```sh
node scripts/modernize-stack.mjs patches --apply
npm run ci:install
npm test
# Review and commit accepted patch candidate.
node scripts/modernize-stack.mjs motion --apply
npm run ci:install
npm run ci:full-core
# Review and commit accepted animation candidate.
node scripts/modernize-stack.mjs typescript --apply
npm run ci:install
npm run ci:full-core
# Revert candidate if framework/compiler API integration fails.
```

Evaluate Node 26 with both lockfiles, CI runners and the actual production WebSocket host before changing root engines or deployment settings. Node 24 remains supported. Upgrade workflow pins and Node types coherently; verify provider configuration before deployment.

React Compiler: install the verified stable babel-plugin-react-compiler release in apps/web, then trial Next's reactCompiler option in an isolated candidate. Start with low-risk presentational components or annotation mode; profile before expanding. Do not remove manual memoization or alter game hooks without evidence.

AnimateView/Activity: evaluate only with compatible React and Motion versions. The current native scene ownership must be replaced, not duplicated, if a new API demonstrably improves navigation. Keep interactive gameplay outside snapshot transitions. Web Workers: profile the actual bot decision path before introducing serialization or worker lifecycle cost; do not change authoritative decisions.

## Release gate

- Run locked installs, typecheck, integrated build, rules and engine parity.
- Run existing full browser acceptance and focused scene-motion scenario on the integrated local server. Validate native/fallback routes, hidden tabs, reduced motion, quick navigation, drag and group selection, SNAP/SLAM timing, reconnect and the official 58-card deck.
- Compare launch performance JSON (LCP, CLS, JS bytes) and real-time benchmark against the same base/environment. Review browser screenshots, especially mobile.
- Merge and deploy only after green checks; verify deployed runtime, live health and multiplayer. Keep rollback straightforward. No new infrastructure or preview environment is required.

References: https://motion.dev/docs/react-animate-view ; https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler ; https://github.com/vercel/next.js/discussions/95633 ; https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel

Status: candidate commands and scene optimization are prepared; dependency installation, runtime migration, compiler enablement and browser benchmarks require an available execution worker. No claim of measured speedup.
