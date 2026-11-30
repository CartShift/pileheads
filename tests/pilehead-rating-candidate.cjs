"use strict";
const assert=require("node:assert/strict"),R=require("../scripts/rating-candidate.cjs");
assert.deepEqual(R.ratingPair(1000,1000,1).ratings,[1016,984]);
assert.deepEqual(R.ratingPair(1000,1000,0.5).ratings,[1000,1000]);
assert.ok(R.ratingPair(800,1200,1).deltas[0]>16);
assert.ok(R.ratingPair(1200,800,1).deltas[0]<16);
for(let a=0;a<=10000;a+=1000)for(let b=0;b<=10000;b+=1000)for(const score of [0,0.5,1]){
 const r=R.ratingPair(a,b,score),s=R.ratingPair(b,a,1-score);
 assert.equal(r.deltas[0]+r.deltas[1],0);
 assert.equal(r.ratings[0]+r.ratings[1],a+b);
 assert.deepEqual(r.ratings,[s.ratings[1],s.ratings[0]]);
 assert.ok(r.ratings.every(x=>Number.isInteger(x)&&x>=0&&x<=10000));
}
const input={ranked:true,publicMatch:true,withdrawn:false,humans:2,players:2,roundLimit:3,completedRounds:3,seats:[{seat:0,points:2,wins:2},{seat:1,points:1,wins:1}]};
assert.equal(R.outcome(input),1);
for(const patch of [{ranked:false},{publicMatch:false},{withdrawn:true},{humans:1},{completedRounds:2},{roundLimit:5},{seats:[{seat:0,points:3,wins:0},{seat:1,points:0,wins:3}]}])assert.equal(R.outcome({...input,...patch}),null);
for(const args of [[-1,1000,1],[1000,1000,2],[Infinity,1000,0]])assert.throws(()=>R.ratingPair(...args),/invalid/);
console.log("PASS candidate Elo: zero sum, mirror symmetry, bounded ratings and complete ranked-only inputs");
