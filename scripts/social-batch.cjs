"use strict";
// Produce a private review batch. No channel selection, network or publication.
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {privatePath,scenarios}=require("./social-capture.cjs");
const {verify}=require("./creative-video.cjs");
const root=path.resolve(__dirname,"..");
function selectActions(args){
 const list=args.length?args:Object.keys(scenarios);
 if(new Set(list).size!==list.length||list.some(n=>!Object.hasOwn(scenarios,n)))throw Error("Select distinct supported scenarios");
 return list;
}
function command(bin,args){
 const r=spawnSync(bin,args,{cwd:root,stdio:"inherit",timeout:300000});
 if(r.error||r.status!==0)throw Error(bin+" failed");
}
function candidate(action,m){
 if(!Object.hasOwn(scenarios,action)||m.state!=="REVIEW"||m.approval!==undefined||m.brief?.id!=="social-"+action||!/^([a-f0-9]{12})$/.test(m.brief.sourceRelease))throw Error("Not a verified review candidate");
 return {id:m.brief.id,sourceRelease:m.brief.sourceRelease,headline:m.brief.headline,caption:m.brief.caption,
 overlay:m.brief.segments[0].caption,cta:"Play online at pileheads.com",fingerprint:m.fingerprint,
 media:action+"/"+action+"/review/vertical.mp4",cover:action+"/"+action+"/review/cover.png",
 contactSheet:action+"/"+action+"/contact-sheet.png",state:"NEEDS_VISUAL_REVIEW",channels:[]};
}
function run(args){
 if(!args.length)throw Error("Usage: node scripts/social-batch.cjs <new-private-directory> [scenario ...]");
 const out=privatePath(args[0]),actions=selectActions(args.slice(1));
 fs.mkdirSync(out,{mode:0o700});
 const report={schema:"pileheads-social-batch-v1",createdAt:new Date().toISOString(),candidates:[],failures:[],publication:"disabled"};
 for(const action of actions){
  try{
   const dir=path.join(out,action),review=path.join(dir,action,"review");
   command(process.execPath,[path.join(root,"scripts/social-capture.cjs"),action,dir]);
   command(process.execPath,[path.join(root,"scripts/verify-social-review.cjs"),review]);
   const m=JSON.parse(fs.readFileSync(path.join(review,"manifest.json"),"utf8"));
   verify(review,m);
   const item=candidate(action,m);
   const sheet=path.join(out,item.contactSheet);
   command("ffmpeg",["-hide_banner","-loglevel","error","-nostdin","-i",path.join(out,item.media),"-vf","fps=1/2,scale=270:480,tile=3x1","-frames:v","1","-threads","1",sheet]);
   const png=fs.readFileSync(sheet);
   if(png.readUInt32BE(16)!==810||png.readUInt32BE(20)!==480)throw Error("Unexpected contact sheet dimensions");
   if(report.candidates.length&&report.candidates[0].sourceRelease!==item.sourceRelease)throw Error("Mixed source revisions");
   report.candidates.push(item);
  }catch(e){report.failures.push({action,error:String(e.message).slice(0,200)});}
 }
 fs.writeFileSync(path.join(out,"batch.json"),JSON.stringify(report,null,2)+"\n",{flag:"wx",mode:0o600});
 console.log("PRIVATE REVIEW BATCH:",report.candidates.length,"candidates,",report.failures.length,"failures");
 if(report.failures.length)process.exitCode=1;
}
if(require.main===module)try{run(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={selectActions,candidate};
