"use strict";
const assert=require("node:assert/strict"),path=require("node:path"),os=require("node:os");
const {makeBrief,privatePath,scenarios}=require("../scripts/social-capture.cjs");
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
console.log("PASS social capture brief contracts and private output path");
