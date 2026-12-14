"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../vercel-static");
const source = path.resolve(__dirname, "../dist");
const read = p => fs.readFileSync(path.join(root,p));
assert.deepEqual(read("index.html"), fs.readFileSync(path.resolve(__dirname,"../apps/web/out/index.html")));
for (const name of ["index.html","app.js","online.js","classic-clean.css","classic-premium.css"]) assert.ok(!fs.existsSync(path.join(root,"pilehead",name)),name+" must not be published");
for (const route of ["play","stack","how-to-play","deck","profile"]) {
  const html = read(route + ".html").toString("utf8");
  assert.match(html, /_next\/static\//, "exported " + route + " must load client JS");
  assert.match(html, /PILEHEADS/, route + " should be a rendered PILEHEADS page");
}
assert.ok(fs.readdirSync(path.join(root,"_next","static")).length,
  "Next.js fingerprinted JS and CSS must be served from this same root");
for(const asset of ["stack-characters.webp","stack-sheet.webp","stack-back.webp"])
  assert.ok(fs.statSync(path.join(root,"pilehead/assets",asset)).size > 100,
    "the original deck art must remain present");
console.log("PASS single Render service: Classic retired, /play + /stack published, Next assets available");

const officialHome = read("stack.html").toString("utf8");
for (const label of ["PILEHEADS", "ONE LOSER", "Why PILEHEADS?", "Meet", "Play online", "The physical", "Physical retail launch to be announced."]) {
  assert.ok(officialHome.includes(label), "Official homepage missing: " + label);
}
for (const href of ["/play", "/deck", "/how-to-play"]) {
  assert.ok(officialHome.includes('href="' + href + '"'), "Official homepage missing navigation: " + href);
}
assert.ok(!officialHome.includes("Our new go-to game night game"), "Concept testimonials must not be published");

for (const asset of ["stack-home-faces-v2.webp","stack-home-box-v2.webp","stack-home-back-v2.webp","stack-home-logo-v2.webp"]) {
  const bytes = read("stack-media/" + asset);
  assert.equal(bytes.toString("ascii",0,4),"RIFF","Invalid WebP: " + asset);
  assert.equal(bytes.toString("ascii",8,12),"WEBP","Invalid WebP: " + asset);
}
assert.ok(officialHome.includes("/experimental/pileheads-under-five.webp"), "Homepage must show the approved official 5 DOWN face");
assert.equal(read("experimental/pileheads-under-five.webp").toString("ascii",8,12),"WEBP");
assert.ok(officialHome.includes("58 playing cards. 5 special actions. 5 DOWN."));
assert.ok(officialHome.includes("60 cards: 58 playing + 2 bilingual rule cards"), "Physical edition must state all 60 cards, distinguishing the 58 playable ones");
assert.ok(!officialHome.includes("/stack-media/stack-home-box-web.webp"),"Do not advertise obsolete 54-card packaging");
assert.ok(officialHome.includes("/stack-media/home-logo-640.webp"), "Homepage must use the source-derived logo");

// The current editorial layout keeps four exclusive mascots on the title screen.
for(const layer of ["environment","environment-mobile","mascot-skater","mascot-zen","mascot-ghost","mascot-burn"]){const asset="/stack-media/pile-city/"+layer+".webp";assert.ok(officialHome.includes(asset),"Illustrated environment asset missing: "+layer);assert.equal(read(asset.slice(1)).toString("ascii",8,12),"WEBP");}
// Production asset budgets protect the mobile critical path and responsive variants.
for (const [asset,budget] of [
 ["pile-city/environment-mobile.webp",280000],
 ["pile-city/environment-mobile-600.webp",145000],
 ["pile-city/environment-mobile-420.webp",85000],
 ["home-logo-320.webp",20000],
 ["home-logo-480.webp",32000],
 ["home-logo-640.webp",45000],
 ["home-under-five-180.webp",12000],
 ["home-under-five-360.webp",28000],
]) {
 const bytes=read("stack-media/"+asset);
 assert.equal(bytes.toString("ascii",8,12),"WEBP",asset);
 assert.ok(bytes.length<budget,asset+" exceeds mobile delivery budget");
}
const cssLinks=html=>[...html.matchAll(/href="([^"]+\.css)"[^>]*rel="stylesheet"|rel="stylesheet"[^>]*href="([^"]+\.css)"/g)].map(m=>m[1]||m[2]);
assert.ok(cssLinks(read("play.html").toString("utf8")).some(file=>read(file.slice(1)).includes("--tabletop-layout-ready")),"play retains tabletop CSS");
assert.ok(!cssLinks(officialHome).some(file=>read(file.slice(1)).includes("--tabletop-layout-ready")),"home does not load tabletop CSS");
assert.ok(!officialHome.includes("/stack-media/pile-city/mascot-chef.webp"),"Chef has its own editorial placement on the rules page");
assert.equal(read("stack-media/stack-home-explorer-v2.webp").toString("ascii",8,12),"WEBP");

for (const size of ["mobile"]) {
 const asset="pileheads-gameplay-"+size+".webp";
 const bytes=read("stack-media/"+asset);
 assert.equal(bytes.toString("ascii",8,12),"WEBP",asset);
 assert.ok(bytes.length<180000,asset+" delivery budget");
 assert.ok(officialHome.includes("/stack-media/"+asset),"current illustration missing: "+asset);
}
assert.doesNotMatch(officialHome,/stack-home-gameplay-[^"']*rc3\.webp/,"archived captures must not be used as current artwork");
const press=read("press.html").toString("utf8");
assert.match(press,/pileheads-gameplay-mobile\.webp/);
assert.doesNotMatch(press,/stack-home-gameplay-[^"']*rc3\.webp/);

for(const asset of ["stack-home-box-side-v2.webp","stack-home-box-top-v2.webp"]) { assert.equal(read("stack-media/"+asset).toString("ascii",8,12),"WEBP"); assert.ok(!officialHome.includes("/stack-media/"+asset),"Retain archived packaging assets without presenting them as the new deck"); }
for(const asset of ["print-grain.svg","comic-cloud.svg","barlow-condensed-black-italic.ttf","barlow-OFL.txt"]) assert.ok(read("stack-media/"+asset).length>100,asset);

assert.equal(read("stack-media/stack-home-burn-beach.webp").toString("ascii",8,12),"WEBP");assert.ok(!officialHome.includes("/stack-media/stack-home-burn-beach.webp"));

for (const n of ["faces-web-desktop","faces-web-mobile","logo-web","box-web","explorer-web-desktop","explorer-web-mobile","back-web"]) assert.equal(read("stack-media/stack-home-"+n+".webp").toString("ascii",8,12),"WEBP");
assert.ok(read("stack-media/stack-home-faces-web-mobile.webp").length<250000,"mobile sprite budget");
assert.ok(read("stack-media/stack-home-faces-web-desktop.webp").length<450000,"desktop sprite budget");

// Genuine historical RC3 captures are immutable archives, not active artwork.
for (const [asset,digest] of [["stack-home-gameplay-rc3.webp","060ba98725c812bd6faf250c11465c503ec9bc01f0f9350e4f48ef114136e060"],["stack-home-gameplay-wide-rc3.webp","962cc664dc1615d07525a373c3ab1302f57e4b685b8d54a0ced19d1ed2c1b0c9"],["stack-home-gameplay-desktop-rc3.webp","57274c6d6918fac7b181c94ace8f4aece4a5c309fe0b75fb8e9638f18595afe5"]]) {
 const bytes=read("stack-media/"+asset);
 assert.equal(require("node:crypto").createHash("sha256").update(bytes).digest("hex"),digest,asset+" capture hash");
 assert.ok(bytes.length<50000,asset+" delivery budget");
}

assert.match(read("robots.txt").toString("utf8"),/Sitemap: https:\/\/pileheads\.com\/sitemap\.xml/);
assert.match(read("sitemap.xml").toString("utf8"),/https:\/\/pileheads\.com\/how-to-play/);
const manifest=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../docs/deck-v12.3-asset-manifest.json"),"utf8"));
const currentSprites={legacy:"pilehead/assets/stack-characters.webp",large:"pilehead/assets/stack-characters-v2.webp",desktop:"stack-media/stack-home-faces-web-desktop.webp",mobile:"stack-media/stack-home-faces-web-mobile.webp"};
for(const [variant,asset] of Object.entries(currentSprites))assert.equal(require("node:crypto").createHash("sha256").update(read(asset)).digest("hex"),manifest.variants[variant].sha256,asset+" must match published V12.3 bytes");
assert.ok(read("pilehead/assets/stack-sheet.webp").equals(read("pilehead/assets/stack-characters.webp")),"compatibility sprite is canonical");
assert.ok(read("stack-media/stack-home-faces-v2.webp").equals(read("pilehead/assets/stack-characters-v2.webp")),"homepage sheet is canonical");
const social=read("stack-media/pileheads-social.png");
assert.equal(social.toString("hex",0,8),"89504e470d0a1a0a");assert.equal(social.readUInt32BE(16),1200);assert.equal(social.readUInt32BE(20),630);

for(let i=-1;i<16;i++)for(const width of [140,280]){const image=read("stack-media/cards/"+(i<0?"back":"face-"+i)+"-"+width+".webp");assert.equal(image.subarray(8,12).toString(),"WEBP");assert.ok(image.length<50000,"individual web face delivery budget");}

// Curated Universe graphics must survive the integrated export.
const universeAssets=["hero-game-night","character-three-chef","character-ten-victory","state-defeat-keep-cool","state-explorer-lost","rule-play-higher"];
let universeBytes=0;
for(const name of universeAssets){
  const asset=read("stack-media/universe/"+name+".webp");
  assert.equal(asset.toString("ascii",0,4),"RIFF",name);
  assert.equal(asset.toString("ascii",8,12),"WEBP",name);
  assert.ok(asset.length>100,name+" must contain image data");
  universeBytes+=asset.length;
}
assert.ok(universeBytes<400000,"curated illustration delivery budget");
assert.ok(officialHome.includes('/stack-media/universe/hero-game-night.webp'),"closing illustration missing");
const rulesHtml=read("how-to-play.html").toString("utf8");
for(const name of ["character-three-chef","rule-play-higher"])assert.ok(rulesHtml.includes('/stack-media/universe/'+name+'.webp'),name+" missing from rules");
assert.ok(read("404.html").toString("utf8").includes('/stack-media/universe/state-explorer-lost.webp'),"branded 404 illustration missing");
console.log("PASS curated Universe assets and integrated public routes");
