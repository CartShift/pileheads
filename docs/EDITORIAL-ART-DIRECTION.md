# Editorial art direction

One illustration, one editorial placement. Do not copy the same decorative pose into multiple headings, tiles, or pages. A character can recur in a genuinely different pose or scene. Keep a single focal illustration per composition; use typography, original pictograms, colour and negative space for secondary sections.

## Ownership

| Asset / illustration | Exclusive editorial placement |
| --- | --- |
| mascot-zen, mascot-ghost, mascot-skater, mascot-burn | Home title scene |
| mascot-hero (9), mascot-chef (3), mascot-dj (2) | Solo, Friends and Quick Play mode tickets respectively |
| hero-game-night | Home closing scene |
| stack-home-burn-beach | Reserved; not used over digital gameplay |
| character-three-chef | Rules hero (distinct pose) |
| rule-play-higher | Rules example |
| character-ten-victory, state-defeat-keep-cool | Round outcome only |
| state-explorer-lost | Not-found page |

The Player HQ uses its own club emblem, and homepage benefits are explained with the authentic card faces they describe. Game mode headings are typography-only. The main brand, card backs, authentic card faces used to explain/show the product, shared textures and background scenery, functional bot avatars, gameplay effect characters and accessibility icons are not editorial decorations and may recur when necessary.

Before adding decorative art, check the ownership table and the actual rendered page (including CSS pseudo-elements). Do not solve repetition by creating an indistinguishable crop, mirror or recolour of the same illustration. Preserve existing mobile composition, reduced-motion settings and transition continuity. Browser acceptance checks mascot and universe image uniqueness across the main public routes; manual visual review still matters for composite imagery and alternate asset filenames.

The Quick Play crew (`ai-roster.cjs`) uses the seven mascot faces as functional AI avatars in the Quick Play panel, at the table and in the player dialog. They always appear with a name and an AI label.

## Authentic product capture

Use actual browser gameplay, not synthetic tabletop illustrations, for the online game showcase and press kit. The current mobile capture was taken on 2026-12-27 from the redesigned table (`table-spectacle.css`), in a real three-player bot match at 390 × 844 and double pixel density. Refresh after meaningful game UI or deck changes. Run the integrated build, launch the local server, start a solo bot match in a fresh Playwright context, wait for the real hand and play phase, and export a WebP from the unmodified screenshot. Desktop and tablet captures should be added only when independently captured and verified.

## The comic register

One graphic language runs through the site and the game: heavy ink (`#1a120d`) around flat, saturated printed colour, a sunburst behind the subject, and the display face set very large with an ink stroke.

- `lib/crew.ts` is the cast list: each of the fifteen faces has its own ground and glow colour, a nickname and one exact rule sentence. The homepage showcase and the deck page read from it. Colours in `public-spectacle.css` repeat the same pairs, so change both together.
- `home.module.css` owns the homepage, `public-spectacle.css` the other public pages and Player HQ, `table-spectacle.css` the lobby, table, dialogs and round results.
- Every public page has one poster colour, set by its `data-public-page` route. The shared page ground stays `#103638`.
- First out is gold, escaped is teal and the Pilehead is plum. Outcome art stays on the results screen.
- Text sits on solid colour or an ink plate, never directly on the bright rays. Forced colours drop all of it.
