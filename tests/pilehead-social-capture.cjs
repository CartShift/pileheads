"use strict";
const assert=require("node:assert/strict"),path=require("node:path"),os=require("node:os");
const {makeBrief,privatePath,chooseStart,scenarios}=require("../scripts/social-capture.cjs");
const {validateVideoBrief}=require("../scripts/creative-video-core.cjs");
for(const name of Object.keys(scenarios)){
 const b=makeBrief(name,2.4,"abcdef123456");
 assert.equal(validateVideoBrief(b).duration,6);
 assert.equal(b.segments[0].file,"capture.webm");
 assert.equal(b.segments[0].audio,"mute");
 assert.equal(b.sourceRelease,"abcdef123456");
}
assert.throws(()=>makeBrief("unknown",0,"abcdef123456"));
assert.throws(()=>makeBrief("burn",-1,"abcdef123456"));
assert.throws(()=>privatePath(path.resolve(__dirname,"../private-campaign")));
assert.equal(privatePath(path.join(os.tmpdir(),"pileheads-social-test")),path.join(require("node:fs").realpathSync(os.tmpdir()),"pileheads-social-test"));
assert.equal(chooseStart(12,1),0);
assert.equal(chooseStart(12,11),6);
assert.ok(Math.abs(chooseStart(12,5)-3.4)<1e-8);
assert.throws(()=>chooseStart(5,2));
assert.throws(()=>chooseStart(10,20));
assert.equal(makeBrief("under",0,"abcdef123456").segments[0].caption,"Now play five or lower.");
console.log("PASS social capture brief contracts, timing and private output path");
