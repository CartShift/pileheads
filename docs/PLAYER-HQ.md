# Player HQ: profile experience specification
## Goal
Replace the settings-first profile with a distinctive collectible-card player hub using the existing PILEHEADS visual system. Mobile first; one primary next action. Do not invent player statistics, avatars, rankings or paid benefits.
## Design
- Shared header, paper grain, teal hero, yellow accents, display typography, existing victory illustration. Decorative card is not a new game card.
- Signed-out: optional Google sign-in, play without sign-in, secondary local guest pass. Signed-in: nickname-led hero, play with saved preferences, identity, progression and private history. No identity data is shown before a successful account response.
- Account edits are opt-in, with cancel/reset, success and error states. The official illustrated deck is the only public gameplay/profile option. Historical stored deck values remain valid API input; preference saves use refined, and gameplay normalizes local legacy choices. No bulk migration or removal of legacy print/gallery assets.
- Progress uses server XP, level and achievement contract only. Locked achievements distinct from earned ones; no false progress while loading. Recent 50 opted-in rounds, accurate first-out/pilehead terminology, 90-day history, accessible empty state.
- Account controls separated from play. Existing confirmation, sign-out, deletion, guest profile expiry and consent semantics unchanged. No new endpoints, flags, cookies, analytics or schema.
## Implementation
- `app/profile/page.tsx`: page shell, title, legal footer. `app/profile/player-hq.css`: scoped CSS, responsive grid, reduced motion and focus.
- `components/account-panel.tsx`: state-aware hero, display/edit identity, existing mutation lock and URL checks, explicit settings disclosure and danger actions.
- `player-progression.tsx`, `saved-round-history.tsx`: truthful data visuals, accessible native progress, achievement/result styling, empty states. `player-profile.tsx`: guest pass, existing guest behavior.
- Keep existing browser contract tests; adjust to explicit edit interaction, verify closed editor on reload, preserve provider redirect, logout, import, profile application, history, progression and deletion assertions.
## Acceptance
- Full exact-head CI and browser acceptance; check 320, 360, 390, 768 and desktop widths; no horizontal overflow, readable focus and keyboard operation, touch targets >=44px.
- Real signed-out and signed-in checks on production, including failed auth, persistence, logout, cancellation and deletion (use disposable test account only). No private data in screenshots.
- Shared guest/account editor, loading skeletons, history filters, responsive focus and motion states, canonical live deck. Browser tests capture synthetic signed-in and signed-out profile screenshots at mobile and desktop and exercise five widths; real-device and live account acceptance remain separate.
