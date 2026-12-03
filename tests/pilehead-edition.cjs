"use strict";
const assert=require("node:assert/strict");
const {pileheadEdition}=require("../apps/web/lib/pilehead-edition.cjs");
const {resultCard}=require("../apps/web/lib/result-card-core.cjs");
for(const kind of ["first","escaped","loss"]){
 const variants=new Set();
 for(let moves=0;moves<12;moves++){
  const edition=pileheadEdition(kind,moves);
  assert.deepEqual(edition,pileheadEdition(kind,moves));
  assert.deepEqual(resultCard({phase:"over",kind,players:4,moves,drill:false}).headline,edition.headline);
  assert.equal(edition.headline.length,2);
  variants.add(edition.headline[0]);
 }
 assert.equal(variants.size,3);
}
for(const kind of ["__proto__","constructor","neutral",null])assert.equal(pileheadEdition(kind,2),null);
for(const moves of [-1,NaN,Infinity,1.5,"2"])assert.equal(pileheadEdition("first",moves),null);
const edition=pileheadEdition("loss",0);edition.headline[0]="tampered";
assert.notEqual(pileheadEdition("loss",0).headline[0],"tampered");
console.log("PASS Pilehead Times: stable outcome copy, variation and result-card parity");
