# Social Engine: private gameplay capture

Zero new subscriptions. Reuse the production browser acceptance scenarios and existing FFmpeg renderer; no Remotion or paid AI API is required. This is opt-in and does not modify game rules, runtime UI, the database or deployment configuration.

## Setup and execution
Use the existing project installation and integrated build, a local Chromium installation for Playwright, FFmpeg and ffprobe. Use a private, already-existing parent directory outside the public repository. Run the lightweight contract test:

```sh
node tests/pilehead-social-capture.cjs
```

Generate each review candidate (choose a new output directory per run):

```sh
node scripts/social-capture.cjs boomerang /private/social/boomerang-run
node scripts/social-capture.cjs burn /private/social/burn-run
node scripts/social-capture.cjs under /private/social/under-run
node scripts/social-capture.cjs reset /private/social/reset-run
node scripts/social-capture.cjs ghost /private/social/ghost-run
```

The existing integrated browser test performs actual legal moves using deterministic local game fixtures. It verifies the real visual/engine events before creating review exports. The optional recording is a real browser recording, not an animation mock; no private live room or player accounts are used. The output contains raw source, editing brief, source commit, MP4, PNG cover and integrity manifest. Playwright video start is approximate; inspect each clip to verify the hook and both beats, re-edit the brief if needed, and render to a fresh directory. Audio is muted deliberately; use only separately cleared audio if needed.

Review the output on mobile: hook timing, actual gameplay, latest official 58-card art/rules, safe area and legibility, no fake packaging, no personal data, no stock artwork and no misleading claims. Approval is separate and manual; do not approve technical fixtures. No public media hosting, channel IDs, API keys, schedules or publishing actions are configured by this change.

## Daily automation
The existing Creative Studio provides artwork and reviewable assets. The Social Engine checks Buffer ideas and drafts, deduplicates by concept, produces candidates when a local execution environment is available, and saves an accurate production status. Keep footage and manifests outside this public repository. No fake delivery confirmation. When the owner selects channels, verify ownership and the free plan, then use the existing Buffer draft workflow; publication is gated separately. Do not select or connect channels on the owner's behalf.

## Limitations
Browser acceptance and rendered footage must be verified on a runner with the actual built game, Playwright and FFmpeg. These five formats cover special action spotlights; SNAP, SLAM, ordinary turns, endgame and branded static content are additional candidates, not claimed as captured by this script.

## Focused acceptance
The social-capture workflow runs on a standard GitHub-hosted runner, builds once and validates all five actual game captures. It checks hashes, state, source revision, H.264/AAC format, duration and cover dimensions, then removes all temporary footage. No media artifacts are uploaded from this public repository. A successful CI run verifies technical output, not creative quality; actual private exports must still be inspected in the production workspace before approval.

## Batch production and visual review
After building once, run `node scripts/social-batch.cjs /private/social/new-batch` for all five scenarios, or add scenario names to select a subset. The script runs them sequentially, validates every video and cover, and creates a three-frame contact sheet and `batch.json` index with copy, source revision, fingerprint and relative media paths. A failed candidate is excluded from the index and recorded; the command exits nonzero if any candidate failed. All successful candidates remain NEEDS_VISUAL_REVIEW; no channel is selected and no file is uploaded or published. Inspect the complete video (the contact sheet is only a triage aid), then place the real draft files in the private Drive workspace. The focused CI validates this batch but deletes temporary output rather than publishing artifacts from the public repo.
