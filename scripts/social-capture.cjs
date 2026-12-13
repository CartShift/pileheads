"use strict";
// Opt-in recording of verified browser scenarios; never publishes or uploads.
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {performance}=require("node:perf_hooks");
const {render,probe}=require("./creative-video.cjs");
const root=path.resolve(__dirname,"..");
const scenarios=Object.freeze({
 boomerang:{test:"boomerang",headline:"RETURN TO SENDER",caption:"DUMP. Counter-DUMP. Friendship tested.",overlay:"The pile comes straight back."},
 burn:{test:"motion",headline:"BURN IT ALL",caption:"Some problems are solved with fire.",overlay:"Watch the pile disappear."},
 under:{test:"motion",headline:"MEET 5 DOWN",caption:"Everybody was having a good time. Then 5 DOWN showed up.",overlay:"Now play five or lower."},
 reset:{test:"motion",headline:"HIT RESET",caption:"A fresh start changes everything.",overlay:"A new limit. A new chance."},
 ghost:{test:"motion",headline:"GHOST MODE",caption:"Some cards just don't want to be noticed.",overlay:"Watch what happens next."}
});
function privatePath(input){
 const abs=path.resolve(input),parent=fs.realpathSync(path.dirname(abs));
 const real=path.join(parent,path.basename(abs));
 const relative=path.relative(root,real);
 if(!relative||(!relative.startsWith(".."+path.sep)&&relative!==".."&&!path.isAbsolute(relative)))throw Error("Keep campaign captures outside the public repository");
 return real;
}
function makeBrief(name,start,release){
 if(!Object.hasOwn(scenarios,name)||!Number.isFinite(start)||start<0)throw Error("Invalid capture brief");
 const item=scenarios[name];
 return {id:"social-"+name,headline:item.headline,caption:item.caption,sourceRelease:release,
 sourceApprovedForReview:true,segments:[{file:"capture.webm",start,duration:6,caption:item.overlay,kind:"gameplay",audio:"mute"}]};
}
function chooseStart(length,elapsed){
 if(!Number.isFinite(length)||length<6||!Number.isFinite(elapsed)||elapsed<0||elapsed>length+2)throw Error("Recording too short or action timing invalid; review raw footage");
 return Math.max(0,Math.min(elapsed-1.6,length-6));
}
function recording(name){
 if(!process.env.PILEHEAD_SOCIAL_CAPTURE_DIR)return null;
 if(!Object.hasOwn(scenarios,name))throw Error("Unknown recording scenario");
 const parent=fs.realpathSync(process.env.PILEHEAD_SOCIAL_CAPTURE_DIR);
 const dir=privatePath(path.join(parent,name));
 fs.mkdirSync(dir,{mode:0o700});
 const raw=path.join(dir,"raw");fs.mkdirSync(raw,{mode:0o700});
 let began=null,marked=null,passed=false;
 return {
  options:{recordVideo:{dir:raw,size:{width:390,height:844}}},
  begin(){if(began!==null)throw Error("Capture already started");began=performance.now();},
  mark(){if(began===null)throw Error("Capture page not started");marked=performance.now();},
  async complete(){
   if(marked===null)throw Error("Missing action marker");
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,marked+7100-performance.now())));
   passed=true;
  },
  async close(context,page){
   const video=page.video();
   await context.close();
   if(!passed)return;
   if(!video)throw Error("No browser recording");
   const file=path.join(dir,"capture.webm");
   await video.saveAs(file);
   const length=Number(probe(file).format.duration);
   // Playwright starts encoding asynchronously; leave a conservative lead-in.
   // Operator must review the exact timing and the visible actual action.
   const start=chooseStart(length,(marked-began)/1000);
   const git=spawnSync("git",["rev-parse","--short=12","HEAD"],{cwd:root,encoding:"utf8"});
   if(git.status!==0||!/^[a-f0-9]{12}$/.test(git.stdout.trim()))throw Error("Cannot establish source commit");
   const brief=makeBrief(name,start,git.stdout.trim());
   const input=path.join(dir,"brief.json");
   fs.writeFileSync(input,JSON.stringify(brief,null,2)+"\n",{flag:"wx",mode:0o600});
   const manifest=render(input,dir,path.join(dir,"review"));
   fs.rmSync(raw,{recursive:true,force:true});
   console.log("SOCIAL REVIEW ONLY:",path.join(dir,"review"),manifest.fingerprint);
  }
 };
}
function main(args){
 if(args.length!==2||!Object.hasOwn(scenarios,args[0]))throw Error("Usage: node scripts/social-capture.cjs <boomerang|burn|under|reset|ghost> <new-private-directory>");
 const [name,target]=args,dir=privatePath(target);
 fs.mkdirSync(dir,{mode:0o700});
 const result=spawnSync(process.execPath,["tests/stack-next-browser.cjs"],{cwd:root,stdio:"inherit",env:{...process.env,STACK_ACCEPTANCE_SCENARIO:scenarios[name].test,STACK_MOTION_ACTION:name,PILEHEAD_SOCIAL_CAPTURE_DIR:dir},timeout:240000});
 if(result.error||result.status!==0)throw Error("Capture failed; no approved or scheduled post was created");
 const output=path.join(dir,name,"review","manifest.json");
 if(!fs.existsSync(output))throw Error("Scenario produced no review export");
}
if(require.main===module)try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={recording,makeBrief,privatePath,chooseStart,scenarios};
