"use strict";
const fs=require("node:fs"),path=require("node:path");
const {verify}=require("./creative-studio.cjs");
// Export an operator-reviewed LOCAL manifest. No media upload, file paths,
// reviewer identity or approval authority are transferred to the web panel.
function handoff(dir,now=Date.now()){
 const file=path.join(dir,"manifest.json");
 if(fs.statSync(file).size>100000)throw Error("Manifest too large");
 const m=JSON.parse(fs.readFileSync(file,"utf8"));verify(dir,m);
 if(!["APPROVED","SCHEDULED"].includes(m.state)||m.approval?.fingerprint!==m.fingerprint||m.approval?.rightsConfirmed!==true||m.approval?.claimsChecked!==true||!["feed.png","story.png","square.png"].every(name=>m.files.some(x=>x.name===name)))throw Error("Reviewed PNG creative required");
 const date=m.state==="SCHEDULED"?Date.parse(m.schedule?.at||""):now+86400000;
 if(!Number.isFinite(date)||date<=now||date>now+366*86400000||m.state==="SCHEDULED"&&m.schedule?.platform!=="instagram")throw Error("Future Instagram plan required");
 return {schema:"pileheads-marketing-handoff-v1",workflow:"social_post",title:m.brief.headline.join(" "),content:m.brief.caption,source:"instagram",medium:"organic_social",campaign:"playtest",scheduledFor:new Date(date).toISOString(),creativeFingerprint:m.fingerprint};
}
if(require.main===module){try{if(process.argv.length!==3)throw Error("Usage: node scripts/marketing-creative-handoff.cjs <approved-private-directory>");process.stdout.write(JSON.stringify(handoff(process.argv[2]),null,2)+"\n");}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={handoff};
