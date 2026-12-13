"use strict";
const assert=require("node:assert/strict");
const {characterFor,characterQuip}=require("../apps/web/lib/card-personality.cjs");
for(const id of ["reset","ghost","down-five","skip","burn","dump"]){
 const c=characterFor(id);assert.ok(c.name&&c.bio&&c.quip);assert.ok(Object.isFrozen(c));
}
for(const id of ["__proto__","constructor","unknown",null])assert.equal(characterFor(id),null);
assert.equal(characterQuip("under","1–4"),null);
assert.equal(characterQuip("under","1–5"),"Keep it low.");
assert.equal(characterQuip("dump","COUNTER DUMP"),"Return to sender.");
for(const kind of ["snap","slam","combo","pickup","reject","unknown"])assert.equal(characterQuip(kind,kind),null);
console.log("PASS editorial character registry and move flavor");
