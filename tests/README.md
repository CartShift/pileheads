# Test suites

Tests are intentionally kept at existing paths until the active PRs and all runner references are reconciled. The prefix is not a product brand choice; it is currently a discovery contract.

| Suite | Entry point / scope |
| --- | --- |
| Deterministic regressions | `npm test`: scripts/test.mjs discovers pilehead-*.cjs and an explicit allowlist |
| Fast acceptance | `npm run ci:fast`: TypeScript, deterministic tests and shared assets |
| Integrated build | `npm run ci:full-core`: build, deterministic tests, integrated server and SEO |
| Browser | `npm run ci:browser-test` after the documented build and browser setup |
| PostgreSQL | Dedicated workflow files and PostgreSQL scripts; use isolated test databases |
| Live smoke | scripts/smoke-live.cjs; only against an authorized target |

See [CI](../docs/CI.md) for the actual commands and acceptance gates. A skipped suite is not a pass. Browser emulation does not replace real-device testing.

Before moving or renaming a test, update every runner and workflow reference and compare the discovered test set before and after the change.
