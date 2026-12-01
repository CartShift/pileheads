"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {pageFor,safeReferrer,isProductionHost,isMeasurementId,isPrivacyUrl,analyticsConfig}=require("../apps/web/lib/ga4-core.cjs");
test("public route allowlist and fixed attribution",()=>{
  assert.deepEqual(pageFor("/deck/","?utm_source=instagram&utm_campaign=launch&room=SECRET&email=private@example.com"),{page_title:"Deck",page_location:"https://pileheads.com/deck?utm_source=instagram&utm_campaign=launch"});
  assert.equal(pageFor("/","?utm_source=private@example.com").page_location,"https://pileheads.com/");
  assert.equal(pageFor("/deck","?utm_source=deck_updates&utm_medium=email&utm_campaign=deck_update&token=secret").page_location,"https://pileheads.com/deck?utm_source=deck_updates&utm_medium=email&utm_campaign=deck_update");
  assert.equal(pageFor("/deck","?utm_source=deck_updates&utm_medium=email&utm_campaign=private").page_location,"https://pileheads.com/deck");
  for(const [path,title] of [["/strategy","Strategy"],["/guides/shithead-vs-pileheads","Shithead comparison"],["/guides/shithead-card-game-rules","Shithead rules"],["/play-with-friends","Play with friends"]])assert.deepEqual(pageFor(path,"?room=SECRET&token=secret&email=private@example.com"),{page_title:title,page_location:"https://pileheads.com"+path});
  for(const path of ["/play","/profile","/deck-updates","/shop","/commerce-admin","/press","/growth","/quick-play","/checkout","/constructor","/toString"])assert.equal(pageFor(path),null);
});
test("referrers never contain paths, credentials, query strings or fragments",()=>{
  assert.equal(safeReferrer("https://user:pass@example.org/private?room=secret#x"),"https://example.org/");
  assert.equal(safeReferrer("javascript:alert(1)"),"");
  assert.equal(safeReferrer(""),"");
});
test("activation prerequisites",()=>{
  assert.equal(isProductionHost("pileheads.com"),true);
  assert.equal(isProductionHost("preview.vercel.app"),false);
  assert.equal(isMeasurementId("G-ABC123"),true);
  assert.equal(isMeasurementId("G-ABC<script>"),false);
  assert.equal(isPrivacyUrl("https://pileheads.com/privacy"),true);
  assert.equal(isPrivacyUrl("https://pileheads.com/privacy?token=secret"),false);
});

test("production analytics configuration needs no environment variables",()=>{
  assert.deepEqual(analyticsConfig(),{id:"G-YK7G5BV6TK",privacy:"https://pileheads.com/privacy",enabled:true});
  assert.equal(analyticsConfig(undefined,"0").enabled,false);
  assert.equal(analyticsConfig("invalid").enabled,false);
  assert.equal(analyticsConfig("G-CITEST0001").id,"G-CITEST0001");
});
