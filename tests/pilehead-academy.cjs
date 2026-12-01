"use strict";
const assert=require("node:assert/strict"),A=require("../apps/web/lib/academy-core.cjs");
assert.deepEqual(A.decode(null),[]);assert.deepEqual(A.decode("bad"),[]);
assert.deepEqual(A.decode('{"version":2,"completed":["snap"]}'),[]);
assert.deepEqual(A.normalize(["counter","snap","snap","bogus"]),["snap","counter"]);
assert.deepEqual(A.decode(A.encode(["slam","counter"])),["slam","counter"]);
for(const [id,type] of [["snap","followup"],["slam","slam"],["counter","counter-dump"]]){
 assert.equal(A.achieved(id,2,[{type,seat:0,move:3}]),true);
 assert.equal(A.achieved(id,2,[{type,seat:1,move:3}]),false);
 assert.equal(A.achieved(id,2,[{type,seat:0,move:2}]),false);
 assert.equal(A.achieved(id,2,[{type:"take",seat:0,move:3}]),false);
}
assert.equal(A.achieved("counter",1,[{type:"counter-pass",seat:0,move:2}]),false);
assert.equal(A.achieved("bogus",0,[{type:"slam",seat:0,move:1}]),false);
console.log("PASS academy: versioned local mastery and verified learner actions");

for(const action of ["reset","ghost","skip","burn","dump"]){
 assert.equal(A.achieved(action,2,[{type:"play",action,seat:0,move:3}]),true);
 assert.equal(A.achieved(action,2,[{type:"play",action:"number",seat:0,move:3}]),false);
 assert.equal(A.achieved(action,2,[{type:"play",action,seat:1,move:3}]),false);
}

assert.equal(A.achieved("down-five",2,[{type:"play",rank:5,seat:0,move:3}]),true);
assert.equal(A.achieved("down-five",2,[{type:"play",rank:6,seat:0,move:3}]),false);
assert.equal(A.achieved("down-five",2,[{type:"play",action:"under",seat:0,move:3}]),false);
