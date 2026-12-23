# PILEHEADS agent instructions

Read the root README.md and relevant project documentation before making changes. Preserve existing game rules, engine authority, privacy boundaries, original brand assets and release gates.

## Local-first development and visual verification

- Prefer the agent's available execution environment (including an isolated cloud workspace with a terminal) for implementation, debugging, builds, tests and screenshots. Do not equate lack of access to the user's computer with lack of local execution.
- Before falling back to remote CI, inspect the available workspace, wait for an initializing environment when needed, obtain the current repository checkout, read project instructions and check the required runtime, dependency manager, cached dependencies and browser capabilities. Reuse an existing checkout, server and browser installation when practical. Never bypass network or TLS security restrictions.
- For UI work, run the actual changed application on localhost, exercise the relevant interactions in a real headless/browser session (Playwright or Puppeteer), capture screenshots and inspect them visually. Test at least a representative mobile and desktop viewport, plus relevant states, when the change affects both. Iterate locally until the result is satisfactory.
- Prefer the repository's existing development commands, browser tests and fixtures. Use system Chromium if available and compatible. Use isolated synthetic test data or documented local emulators/mocks for private or credential-dependent flows; clearly label mocked results. Do not replace real UI verification with a generated mockup or a screenshot of stale production code.
- **Do not create a commit, push, PR, GitHub Actions run, preview deployment or production deployment merely to obtain a screenshot, inspect a small UI change or run an intermediate test.** Keep iterative changes and screenshots in the workspace; do not commit transient screenshots unless explicitly requested or needed as maintained test fixtures.
- Run targeted local tests during iteration, then the relevant regression checks once the change is ready. Group related changes into a single coherent PR. Use existing required CI checks for final integration/release verification and preserve branch protection, security checks and deployment authorization.
- If local execution is genuinely blocked (for example repository access, required runtime, unavailable dependencies or credentials), report the specific failed attempt and distinguish what can still be checked locally from what needs remote verification. Use remote CI only when necessary and authorized, not as the automatic fallback. Do not weaken checks or invent verification results.
- In the handoff, distinguish locally verified behavior, mocked/emulated behavior, CI results, deployed smoke tests and unverified physical-device behavior. Provide actual visual evidence when requested.

### PILEHEADS local commands

- Use the repository-required Node.js 26 and npm. Install with `npm run ci:install` (root and apps/web).
- For fast UI iteration, start `npm run dev --prefix apps/web` and open `/play` on its local origin. Bot play does not require production database credentials.
- For integrated verification, use `npm run build` then `node scripts/render-server.cjs` (default port 10000). Use the documented mock Neon/browser harness for online flows when real credentials are not appropriate.
- Use targeted existing tests, e.g. `npm run test:web`, `npm test`, and `npm run test:integrated` when relevant. Use `npm run ci:fast` and the appropriate existing full checks for final integration; `npm run ci:browser-setup` is available when browser dependencies are missing.
- Vercel is the canonical hosted deployment. Do not deploy merely for visual iterations; do not treat local, emulator or CI success as physical-device or production acceptance.
