"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
const shared=read("apps/web/public/stack-media/stack-design-system.css");
for(const token of ["--brand-paper:#f9ebcb","--brand-ink:#191b19","--brand-yellow:#f6c32c","--brand-red:#ce302d","--brand-teal:#006675","--brand-display:","@media screen","@media print"])assert.ok(shared.includes(token),token);
for(const page of ["endgame-lab","gallery","playtest","print"]){const html=read("resources/pilehead/"+page+".html");assert.ok(html.includes('href="/stack-media/stack-design-system.css"'),page);assert.ok(html.includes('href="/"'),page);assert.ok(html.includes('stack-home-logo-web.webp'),page)}
assert.ok(read("apps/web/app/layout.tsx").includes("/stack-media/stack-design-system.css"));
assert.ok(read("apps/web/app/homepage-refinement.module.css").includes("var(--brand-display)"));
const game=read("apps/web/components/game-table.tsx"), header=read("apps/web/components/site-header.tsx");
assert.match(game,/<BrandLink compact offline=\{offlineNetwork\}\s*\/>/);
assert.match(header,/if\(offline\)return <span className=.*stack-site-brand.*stack-home-logo-web\.webp/);
assert.match(header,/compact\?"logo ":""\)\+"stack-site-brand"/);
assert.match(header,/stack-home-logo-web\.webp/);
assert.match(header,/<BrandLink current=/);
for(const page of ["apps/web/app/page.tsx","apps/web/app/profile/page.tsx","apps/web/app/deck-updates/page.tsx","apps/web/components/public-guide.tsx","apps/web/components/game-table.tsx"])assert.match(read(page),/<SiteHeader\b/);
assert.ok(read("scripts/build-vercel.mjs").includes("stack-design-system.css"));
assert.match(read("resources/pilehead/print.html"),/grid-template-columns:repeat\(3,57mm\);grid-template-rows:repeat\(3,82mm\)/);
assert.match(read("resources/pilehead/playtest.html"),/<title>PILEHEADS · Official Playtest Kit<\/title>/);
console.log("PASS unified PILEHEADS design tokens, all public routes, logo, print geometry and publishing");
