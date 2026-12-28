# Player card

One card replaces the separate device player card and bot-match trophy panels. It is a private, casual collection: never a rank, rating, account XP or anything of value.

## How it fills
- It starts with the first finished round on the device, bot matches included. No setup and no account. Academy drills do not count as rounds.
- A round is 10 points and a trophy is 20. Level L starts at 10 × (L² − 1) points, so a first win reaches level 2.
- Levels open characters and each trophy brings a title. Academy stamps still open the characters and titles they opened before.
- First Out can be won in any round. The other trophies need the full move history, so they are bot-match only.
- Trophies and choices from the two earlier panels are imported once. The card can be cleared or turned off on the profile page.
- Account XP from all-human rounds stays separate and is labelled "XP level".

## Saving it
- After a round, and on the profile, a player can choose to save the card. The offer hides for the visit after "Later" and never blocks the rematch.
- Nothing is sent before that choice. Signing in alone does not save a card. Once saved, later rounds refresh it while signed in.
- Merging keeps the larger counts and every trophy, so retries are harmless. Rounds played on two devices without a refresh between them are not added together.
- Signing out clears the device copy when it is saved, so a shared browser starts fresh. Deleting the account deletes the saved card.
- Values come from the browser and can be edited there. Do not use them for ranking, matchmaking or rewards.

## Activation
Without these steps the card works on the device and no save offer appears.
1. Publish the updated privacy notice (sections 2 and 3) after the operator reviews it.
2. Apply `db/player-cards-v1.sql` as database administrator. It adds one table and one switch that is off.
3. `GRANT SELECT` on `pileheads_product_settings` already covers the new column for both runtime roles.
4. Turn it on: `UPDATE public.pileheads_product_settings SET player_cards=true WHERE singleton;`
5. Check a real save, a second device, sign-out and account deletion. To pause, set the switch to false; device cards keep working.

## Tests
`tests/pilehead-player-card.cjs` (rules and API), `tests/player-cards-postgres.cjs` (real SQL and roles), `tests/stack-player-card-browser.cjs` (browser, mocked account API).
