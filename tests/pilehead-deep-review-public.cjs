"use strict";
// Focused static checks for the deep-review public surface: home move
// demos (incl. SNAP and 5 DOWN), /our-story, public-guide labels, SEO
// registry/sitemap/robots, profile overlap guards, the consent bar, and
// the public print/playtest kit. No build or network needed.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// --- Move demos: five moves, one accessible language -------------------
const demos = read("apps/web/components/move-examples.tsx");
for (const id of ["dump", "burn", "slam", "snap", "down-five"])
  assert.match(demos, new RegExp(`id:"${id}"`), `demo ${id} present`);
assert.match(demos, /freshly drawn matching number immediately/, "SNAP rule stated");
assert.match(demos, /already held does not count/, "SNAP eligibility limit stated");
assert.match(demos, /SNAP alone does not steal the turn/, "SNAP turn rule stated");
assert.match(demos, /next number must be 1–5/, "5 DOWN restriction stated");
assert.match(demos, /aria-pressed=\{x\.id===active\}/, "choice pressed state");
assert.match(demos, /<strong>\{x\.name\}<\/strong>\{" "\}<small>\{x\.title\}<\/small>/, "visible text supplies the button name");
assert.match(demos, /role="status" aria-live="polite"/, "result announced politely");
assert.match(demos, /aria-hidden="true" data-move/, "decorative board hidden from AT");
const demoCss = read("apps/web/components/move-examples.module.css");
assert.match(demoCss, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/, "five choices on desktop");
assert.match(demoCss, /@media\(max-width:900px\)\{\.choices\{grid-template-columns:repeat\(3/, "choices wrap 3+2");
assert.match(demoCss, /\.choice small\{display:block/, "move subtitle visible on mobile");

// --- /our-story: honest facts, comparison link --------------------------
const story = read("apps/web/app/our-story/page.tsx");
assert.match(story, /routeMetadata\("\/our-story"\)/, "story uses SEO registry");
assert.match(story, /PublicShell current="\/our-story"/, "story shell route");
assert.match(story, /made by Yotam/, "creator named");
assert.match(story, /Shithead/, "inspiration named");
assert.match(story, /Palace/, "Palace named");
assert.match(story, /did not invent/, "no invented-mechanics claim");
assert.doesNotMatch(story, /invented (the|its) mechanics(?!.*did not)/, "no invention claim");
assert.match(story, /58-card/, "58-card edition");
assert.match(story, /physical/i, "physical edition covered");
assert.match(story, /online/i, "online edition covered");
assert.match(story, /in playtesting/, "playtest status honest");
assert.match(story, /not for sale yet/, "not-for-sale status honest");
assert.match(story, /href="\/guides\/shithead-vs-pileheads"/, "links to comparison");
assert.match(story, /storySchema/, "story schema emitted");

// --- Public guide: accurate labels, no feedback inbox -------------------
const guide = read("apps/web/components/public-guide.tsx");
assert.ok(guide.includes('href="/play#online-table">Quick Play<'), "Quick Play links directly to the lobby");
assert.ok(!guide.includes('href="/quick-play">Quick Play<'), "public footer avoids the compatibility redirect");
assert.match(guide, /href="\/our-story">Our story</, "Our story label goes to story");
assert.match(guide, /href="\/guides\/shithead-vs-pileheads">Shithead vs\. PILEHEADS</, "comparison labelled as comparison");
assert.match(guide, /Physical deck status/, "shop link labelled by status, not sale");
assert.match(guide, /Public playtest kit/, "playtest kit labelled public");
assert.match(guide, /Print playtest cards/, "print link labelled");
assert.doesNotMatch(guide, /[Ff]eedback inbox/, "no feedback inbox in public nav");
assert.match(guide, /A number card, not an action/, "5 DOWN described accurately");
assert.match(guide, /may counter instead and take the next turn/, "DUMP counter described");
const header = read("apps/web/components/site-header.tsx");
assert.match(header, /"\/our-story"/, "SiteRoute includes story");
assert.match(header, /label:"Our story"/, "menu links story");
assert.doesNotMatch(header, /[Ff]eedback inbox/, "no feedback inbox in header");

// --- SEO: registry, sitemap, robots, schema -----------------------------
const config = JSON.parse(read("apps/web/lib/seo-routes.json"));
const storyRoute = config.routes["/our-story"];
assert.ok(storyRoute && storyRoute.index === true, "story indexable");
assert.ok(storyRoute.title && storyRoute.description, "story title+description");
assert.doesNotMatch(config.routes["/guides/shithead-vs-pileheads"].description, /story/i,
  "comparison description no longer claims to be the story");
const publicRoutes = Object.keys(config.routes).filter((r) => config.routes[r].index);
const sitemap = read("apps/web/public/sitemap.xml");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
const expected = publicRoutes.map((r) => new URL(r, config.origin).href).sort();
assert.deepEqual(sitemapUrls, expected, "sitemap exactly matches indexable registry");
const robots = read("apps/web/public/robots.txt");
assert.match(robots, /^Sitemap: https:\/\/pileheads\.com\/sitemap\.xml$/m, "robots sitemap");
assert.match(robots, /^Disallow: \/api\/$/m, "robots blocks API only");
assert.doesNotMatch(robots, /^Disallow: \/(profile|pilehead|our-story)/m,
  "noindex pages stay crawlable so noindex is read");
const guidesIndex = read("apps/web/app/guides/page.tsx");
assert.match(guidesIndex, /routeMetadata\("\/guides"\)/, "guides index uses SEO registry");
for (const href of ["/how-to-play", "/strategy", "/play-with-friends", "/guides/shithead-card-game-rules", "/guides/shithead-vs-pileheads", "/deck"])
  assert.ok(guidesIndex.includes(`"${href}"`), `guides index links ${href}`);
assert.ok(config.routes["/guides"]?.index === true, "guides index is indexable");
const vercel = JSON.parse(read("vercel.json"));
for (const [source, destination] of [["/guides/shithead-card-game", "/guides/shithead-card-game-rules"], ["/guides/palace-card-game", "/guides/shithead-card-game-rules"], ["/rules", "/how-to-play"]]) {
  const redirect = vercel.redirects.find((r) => r.source === source);
  assert.ok(redirect && redirect.destination === destination && redirect.permanent === true, `${source} permanently redirects to ${destination}`);
}
const home = read("apps/web/app/page.tsx");
assert.match(home, /href="\/play-with-friends">Play card games online with friends</, "home links play-with-friends in context");
const howToPlay = read("apps/web/app/how-to-play/page.tsx");
assert.match(howToPlay, /href="\/play-with-friends">Play with friends online</, "how-to-play links play-with-friends in context");
const seo = read("apps/web/lib/seo.ts");
assert.match(seo, /alternates: \{ canonical \}/, "canonical emitted");
assert.match(seo, /openGraph: \{/, "OG emitted");
assert.match(seo, /twitter: \{ card: "summary_large_image"/, "twitter card emitted");
assert.match(seo, /robots: \{ index: false/, "noindex policy emitted");
assert.match(seo, /storySchema/, "story schema defined");
assert.match(seo, /"@type": "AboutPage"/, "story schema type");
assert.match(seo, /numberOfPlayers/, "game schema player count");

// --- Profile overlap guards ---------------------------------------------
const profileCss = read("apps/web/app/profile/player-hq.css");
assert.doesNotMatch(profileCss, /bottom:-36px/, "art label no longer pushed below hero");
assert.doesNotMatch(profileCss, /right:-20px/, "art label no longer pushed outside hero");
assert.doesNotMatch(profileCss, /transform:scale\(\.7\)/, "hero art not scaled with negative margins");
assert.match(profileCss, /overflow-x:clip/, "profile cannot scroll sideways");
assert.match(profileCss, /\.hq-hero-art\{height:190px;width:min\(240px,100%\)/, "mobile art sized in flow");

// --- Cookie consent bar: compact, consent intact -------------------------
const ga4Css = read("apps/web/app/ga4.css");
assert.match(ga4Css, /width:min\(820px,calc\(100vw - 24px\)\)/, "consent is a slim bottom bar");
assert.match(ga4Css, /\.ga4-actions button\{[^}]*min-height:44px/, "consent targets stay 44px");
assert.match(ga4Css, /\.ga4-actions button\{flex:1/, "reject/allow equal prominence");
const ga4 = read("apps/web/components/google-analytics.tsx");
assert.match(ga4, /Reject analytics/, "reject choice present");
assert.match(ga4, /Allow analytics/, "allow choice present");

// --- Print / playtest: branded public kit, URLs and noindex kept ---------
for (const [file, current] of [["dist/pilehead/print.html", "Print playtest cards"],
                               ["dist/pilehead/playtest.html", "Public playtest kit"]]) {
  const html = read(file);
  assert.match(html, /name="robots" content="noindex, follow"/, `${file} noindex kept`);
  assert.match(html, /name="description"/, `${file} meta description`);
  assert.match(html, /Public Playtest Kit|PUBLIC PLAYTEST KIT/, `${file} branded public kit`);
  assert.match(html, /href="\/our-story">Our story</, `${file} story link accurate`);
  assert.match(html, /href="\/how-to-play">How to play</, `${file} rules link accurate`);
  assert.match(html, new RegExp(`aria-current="page">${current}<`), `${file} current nav label`);
  assert.doesNotMatch(html, /[Ff]eedback inbox/, `${file} no feedback inbox nav`);
  assert.doesNotMatch(html, /href="\/pilehead\/gallery\.html">The deck</, `${file} no legacy deck label`);
  assert.doesNotMatch(html, /href="\/pilehead\/playtest\.html"[^>]*>How to play</, `${file} playtest not mislabelled`);
}
const print = read("dist/pilehead/print.html");
assert.match(print, /58-card/, "print deck is 58 cards");
assert.match(print, /not for sale yet/, "print status honest");
const playtest = read("dist/pilehead/playtest.html");
assert.match(playtest, /href="\/guides\/shithead-vs-pileheads">Shithead vs\. PILEHEADS</,
  "playtest footer comparison labelled accurately");
for (const file of ["dist/pilehead/gallery.html", "dist/pilehead/endgame-lab.html"]) {
  const html = read(file);
  assert.match(html, /href="\/our-story">Our story</, `${file} nav story link`);
  assert.doesNotMatch(html, /[Ff]eedback inbox/, `${file} no feedback inbox nav`);
}

console.log("PASS deep-review public surface: demos, story, labels, SEO, profile, consent, playtest kit");
