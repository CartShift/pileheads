"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const router=require("../api/marketing.js");
const calls=[];
const handler=router.createHandler(Object.fromEntries(["worker","webhook","unsubscribe"].map(action=>[action,async(req,res)=>{calls.push(action);return res.status(200).json({ok:true})}])));
async function call(url){let status;const res={setHeader(){},status(s){status=s;return this},json(){return this}};await handler({url},res);return status}
async function main(){
 assert.equal(router.config.api.bodyParser,false);
 for(const action of ["worker","webhook"])assert.equal(await call("/api/marketing?action="+action),200);
 assert.equal(await call("/api/marketing?action=unsubscribe&token="+"a".repeat(64)),200);
 for(const u of ["","?action=constructor","?action=worker&action=webhook","?action=webhook&token=x","?action=unsubscribe","?action=unsubscribe&token=a&token=b"])assert.ok((await call("/api/marketing"+u))>=400,u);
 assert.deepEqual(calls,["worker","webhook","unsubscribe"]);
 const root=path.join(__dirname,"../api");
 const count=dir=>fs.readdirSync(dir,{withFileTypes:true}).reduce((n,e)=>n+(e.isDirectory()?count(path.join(dir,e.name)):/\.(?:js|mjs|cjs|ts)$/.test(e.name)?1:0),0);
 assert.ok(count(root)<=12,"Vercel Hobby API function budget exceeded");
 console.log("Marketing raw router and Vercel Hobby function budget passed: "+count(root)+" functions");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
