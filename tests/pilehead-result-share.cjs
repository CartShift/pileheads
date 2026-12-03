"use strict";
const assert=require("node:assert/strict");
const {resultShare,PUBLIC_PLAY_URL}=require("../apps/web/lib/result-share-core.cjs");
for(const kind of ["first","escaped","loss"]){
 const payload=resultShare({phase:"over",kind,players:3,room:"PRIVATE_ROOM",seed:"secret",name:"private_name",url:"https://evil.example"});
 assert.equal(payload.title,"PILEHEADS");assert.equal(payload.url,PUBLIC_PLAY_URL);
 assert.ok(!/PRIVATE_ROOM|secret|private_name|evil/.test(JSON.stringify(payload)));
 assert.deepEqual(Object.keys(payload).sort(),["text","title","url"]);
}
const url=new URL(PUBLIC_PLAY_URL);
assert.equal(url.origin,"https://pileheads.com");assert.equal(url.pathname,"/play");
assert.equal(url.searchParams.get("utm_campaign"),"round_result");
for(const sample of [{phase:"play",kind:"first",players:2},{phase:"over",kind:"neutral",players:2},{phase:"over",kind:"loss",players:2,drill:true},{phase:"over",kind:"first",players:6}])assert.equal(resultShare(sample),null);
console.log("Result sharing privacy and outcome contract: passed");

const {tournamentShare}=require("../apps/web/lib/result-share-core.cjs");
const final={rank:1,players:3,rounds:5,final:true,complete:true,sharedFirst:true,name:"private name",room:"PRIVATE"};
assert.match(tournamentShare(final).text,/Shared first place/);
assert.equal(tournamentShare(final).url,PUBLIC_PLAY_URL,"tournament shares use the existing server-compatible result campaign");
const {attributionFromSearch}=require("../apps/web/lib/growth-attribution.cjs");
assert.deepEqual(attributionFromSearch(new URL(tournamentShare(final).url).search),{source:"player_share",medium:"referral",campaign:"round_result"});
assert.ok(!/PRIVATE|private name/.test(JSON.stringify(tournamentShare(final))));
assert.match(tournamentShare({...final,rank:3}).text,/#3 of 3/);
for(const patch of [{final:false},{complete:false},{rank:4},{rounds:4}])assert.equal(tournamentShare({...final,...patch}),null);

const {pileheadEdition}=require("../apps/web/lib/pilehead-edition.cjs");
for(const kind of ["first","escaped","loss"]){
 const payload=resultShare({phase:"over",kind,players:2,moves:5,room:"PRIVATE",name:"SECRET"});
 assert.ok(payload.text.startsWith(pileheadEdition(kind,5).headline.join(" · ")));
 assert.equal(payload.url,PUBLIC_PLAY_URL);assert.ok(!/PRIVATE|SECRET/.test(payload.text));
}
assert.match(resultShare({phase:"over",kind:"loss",players:2,moves:5}).text,/Challenge me/);
