"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {hash}=require("../scripts/creative-studio-core.cjs");
const {handoff}=require("../scripts/marketing-creative-handoff.cjs");
const {parseHandoff}=require("../apps/web/lib/marketing-handoff.cjs");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"pileheads-handoff-"));
try{
 const brief=JSON.parse(fs.readFileSync(path.join(__dirname,"../examples/creative/action-spotlight.json"),"utf8"));
 // Synthetic fixture verifies bytes, not actual render or visual approval.
 const files=[];
 for(const format of ["feed","story","square"])for(const ext of ["html","png"]){const name=format+"."+ext,content=Buffer.from(name);fs.writeFileSync(path.join(dir,name),content);files.push({name,sha256:hash(content)});}
 const m={schema:"pileheads-creative-v1",brief,assets:{},files,state:"REVIEW"};
 m.fingerprint=hash(JSON.stringify({brief:m.brief,assets:m.assets,files:m.files}));
 const save=()=>fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify(m));
 save();assert.throws(()=>handoff(dir),/Reviewed PNG/);
 m.state="APPROVED";m.approval={fingerprint:m.fingerprint,rightsConfirmed:true,claimsChecked:true,reviewer:"private reviewer"};
 save();const result=handoff(dir);assert.equal(result.creativeFingerprint,m.fingerprint);assert.equal(result.content,brief.caption);assert.equal(result.source,"instagram");
 assert.ok(!JSON.stringify(result).includes("private reviewer"));assert.ok(!JSON.stringify(result).includes(dir));
 assert.deepEqual(parseHandoff(JSON.stringify(result)),result);
 assert.throws(()=>parseHandoff(JSON.stringify({...result,mediaUrl:"https://other.invalid/private"})));
 assert.throws(()=>parseHandoff(JSON.stringify({...result,scheduledFor:"2000-01-01T00:00:00.000Z"})));
 fs.appendFileSync(path.join(dir,"feed.png"),"changed");assert.throws(()=>handoff(dir),/changed or missing/);
 console.log("Creative handoff: reviewed immutable bytes, restricted JSON, privacy and tamper rejection passed");
}finally{fs.rmSync(dir,{recursive:true,force:true});}
