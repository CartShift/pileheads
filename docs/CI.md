# PILEHEADS CI: fast feedback, full acceptance

The repository has **two CI levels**, not three overlapping browser runners.

| Level | Trigger | What runs | Purpose |
| --- | --- | --- | --- |
| **Fast checks** | Every relevant PR update (including Draft), and pushes to `main` | Locked npm installs, runtime/tooling/test JavaScript syntax, React TypeScript, all deterministic tests (`npm test`), shared-assets build, publish-boundary assertions | Find common regressions quickly without Chromium or a full Next.js production build |
| **Full acceptance** | Non-draft PR creation/update, Draft → **Ready for review**, manual GitHub Actions dispatch | Typecheck, complete production build, deterministic tests, single-origin server check, **React desktop/mobile browser suite, real HTTP/WebSocket multiplayer with mock Neon** | Verify production-relevant behavior before merging |

### Day-to-day

1. Develop using a **Draft PR**. Each commit runs the fast checks automatically; the full browser suite is skipped.
2. When the change is ready to merge, click **Ready for review**. This automatically triggers full acceptance against that PR's current head. No label or manual workflow trigger is needed.
3. Wait for **both** `PILEHEADS fast: engine, API, types and shared assets` and `PILEHEADS full: React, multiplayer` to pass before merging. If code changes after a green result, the corresponding checks rerun on the new commit.
4. For exceptional debugging, run the **PILEHEADS full acceptance** workflow with `workflow_dispatch`. Fast checks and production smoke still run for relevant main pushes.

When superseded commits arrive, the previous run of the *same workflow* is cancelled. Browser dependencies are cached and the full suite shares **one** installed Chromium and **one** production build for the sole frontend. A draft PR's skipped full job is **not** an approval for merge.

### Local equivalents

```bash
# Fast checks
npm ci
npm ci --prefix apps/web
node scripts/check-runtime-syntax.mjs
npm run typecheck --prefix apps/web
npm test
npm run build:shared-assets

# Full acceptance
npm run build
node tests/stack-single-service.cjs
npm install --no-save playwright@1.65.1
npx playwright install --with-deps --only-shell chromium
node tests/stack-next-browser.cjs
```

Full browser tests run their own local servers, and the multiplayer fixtures replace Neon with an isolated mock. They do **not** verify two real devices or the uptime/configuration of the hosted Vercel service; those still require release smoke checks.

### Visual acceptance

Functional acceptance and visual review are distinct. For a public-facing layout or artwork change, inspect the rendered page at narrow mobile, tablet and desktop widths; compare hierarchy, contrast, whitespace, readable copy, card identity, CTA styling and clipping. The homepage browser suite now measures the lower product and playtest panels at six widths, including the reported desktop regressions. The small `homepage-visual-review` artifact contains focused screenshots at 320, 390, 1350 and 1696 pixels wide, without needing to download the entire gameplay recording bundle. A passing test or screenshot capture alone does not establish that the design was visually reviewed. Report visual inspection as outstanding when those renders cannot be opened, and do not describe the site as visually complete.

### Production protection

**Audit 2026-11-29:** The owner activated a default-branch ruleset; `main` reports `protected: true`, with PR requirements, deletion/force-push restrictions, no bypass actors, and strict status checks enabled. On 2026-12-04 the repository ruleset still reported an empty required status-check list; the integration cannot read classic branch-protection settings (HTTP 403). Populate the exact checks below in GitHub Settings → Rules → Rulesets before relying on enforced CI gates. The current connector cannot modify the ruleset.

Require pull requests, block direct pushes and force pushes, and configure these exact job names after the naming migration is merged. External required-check consumers must migrate explicitly; never waive a required gate:
- `PILEHEADS fast: engine, API, types and shared assets`
- `PILEHEADS full: React, multiplayer`
- `Secret scan (reachable history)`
- `Dependency audit (.)`
- `Dependency audit (apps/web)`

Do not require path-filtered workflows globally: they may never emit a check for unrelated PRs. Verify applicable PostgreSQL, video and benchmark checks separately before merge. Require current merge-base checks for release-critical changes. Draft or skipped full acceptance is not evidence of tested application behavior; explicitly mark code PRs ready and confirm the full suite actually ran. Only known prose-only changes may skip browser execution inside the full job.

PR #240 initially had a failed card-back browser assertion; its latest full acceptance passed. Gitleaks diagnostics isolated a finding to its PR range while the base ancestry passed. Review of the four commit patches against the pinned scanner's rule patterns isolated ordinary `achievement/result` styling prose in the historical Player HQ Markdown documentation, not a credential. Only its exact commit/path/rule/line fingerprint is ignored; the full scanner must still pass before merge. Do not add broad ignores, waive checks, or publish finding reports. Gitleaks emits distinct generic messages for findings and execution failures. A confirmed credential must be revoked/rotated before cleanup.

Vercel remains the primary production target. Run the existing live smoke manually after confirming the deployed revision; it writes one disposable room and intentionally does not certify PR code. Render is not an active deployment target. Its recovery workflow is manual-only and requires explicit owner authorization; never dispatch it routinely. No paid runner upgrades or additional automatic providers are introduced.

CI time is measured from GitHub's actual workflow runs, not estimated from test count. Caching only saves time on cache hits, so compare cold and warm runs separately.

### Hosted runner migration

The repository is now `CartShift/pileheads`. GitHub Actions remains the CI orchestration and status-check interface; Blacksmith runs the Linux jobs. The migration (#106) passed both fast checks and full acceptance. Preserve the Blacksmith runner labels when changing workflows. Monitor actual billed runner usage before increasing machine size or enabling duplicate providers.

## Provider-neutral execution

Use `npm run ci:install` followed by `npm run ci:fast` or `npm run ci:full` (with browser installation). `ci:full-core` excludes browser coverage; `ci:browser-setup` and `ci:browser-test` are separate cacheable stages. All providers use these commands. `-- --plan` prints the selected stage without running it.

GitHub Actions on Blacksmith remains the primary gate. CircleCI and Bitrise are manual fallbacks only; do not run duplicates automatically. CircleCI requires `run_fallback=true`, with `full_acceptance=true` for full acceptance. Bitrise uses the repo-managed config after switching config source in its dashboard and validating the account allowance; no automatic triggers. Native builds are planned, not implemented. Neither fallback has been executed with this new shared script yet. See [CircleCI pilot](circleci-pilot.md).

## Runner right-sizing pilot (2026-11-26)

CartShift's Blacksmith dashboard reported 52 runner minutes on 4 vCPU consuming 104 of 3,000 included 2-vCPU-equivalent minutes. Remaining at the snapshot: 2,896. This is an organization-wide point-in-time observation, not a daily burn rate. Keep full browser acceptance on the existing 4-vCPU runner initially. Pilot 2-vCPU runners for fast checks and the network-bound release mirror/smoke job, without changing OS versions, test coverage, triggers, permissions or release checks. Compare exact job runtime, memory, and billed minutes; revert a size change if reliability or actual normalized consumption worsens. Release smoke requires separate validation on the next intended deployment; do not trigger a production release solely for benchmarking.

Blacksmith's documented CLI offers `blacksmith usage --since 30d --breakdown-by runner_type,repo --format table` and `blacksmith runners catalog --format table`. Use absolute billing-month boundaries for monthly quota tracking. Organization authentication must be configured securely outside the repository; never commit tokens. See https://docs.blacksmith.sh/blacksmith-cli/usage and https://docs.blacksmith.sh/blacksmith-runners/overview. No automatic paid usage or fallback policy is enabled by this pilot.
