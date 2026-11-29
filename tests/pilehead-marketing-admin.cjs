"use strict";
const assert=require("node:assert/strict");
const {marketingAdminAction}=require("../scripts/marketing-admin.cjs");
const {createHandler}=require("../api/growth.js");
const env={PILEHEAD_MARKETING_PREVIEW_ENABLED:"1",PILEHEAD_GROWTH_DATABASE_URL:"mock",PILEHEAD_GROWTH_NOTICE_VERSION:"v1",VERCEL_ENV:"production"};
let calls=0;
const db=async(sql,args)=>{calls++;assert.match(sql,/SELECT count\(\*\)::text AS candidates/);assert.match(sql,/confirmed_at IS NOT NULL AND notice_version=\$1/);assert.deepEqual(args,["v1"]);return [{candidates:"12"}]};
const body={action:"marketing_preview",workflow:"deck_update"};
async function request(handler,payload,origin="https://pileheads.com"){
 let status,value;const headers={};
 await handler({method:"POST",headers:{origin,"content-type":"application/json"},body:payload}, {setHeader(k,v){headers[k]=v},status(n){status=n;return this},json(v){value=v;return this}});
 assert.equal(headers["Cache-Control"],"no-store");return {status,value};
}
async function main(){
 const disabled=await marketingAdminAction(db,{},body);
 assert.equal(disabled.status,503);assert.equal(calls,0);
 const status=await marketingAdminAction(db,env,{action:"marketing_status"});
 assert.equal(status.body.deliveryEnabled,false);assert.equal(status.body.previewEnabled,true);assert.equal(calls,0);
 for(const invalid of [{...body,email:"x@example.invalid"},{...body,workflow:"deck_launch"},{...body,workflow:"welcome"}]){
   assert.equal((await marketingAdminAction(db,env,invalid)).status,400);
 }
 assert.equal(calls,0);
 const noAdmin=createHandler({env,db,admin:async()=>false});
 assert.equal((await request(noAdmin,body)).status,401);assert.equal(calls,0);
 const admin=createHandler({env,db,admin:async()=>true});
 assert.equal((await request(admin,body,"https://other.invalid")).status,403);assert.equal(calls,0);
 const preview=await request(admin,body);assert.equal(preview.status,200);assert.equal(preview.value.candidateCount,12);assert.equal(preview.value.deliveryEnabled,false);assert.equal(calls,1);
 assert.equal((await marketingAdminAction(async()=>[{candidates:"invalid"}],env,body)).status,503);
 console.log("Marketing admin: auth, origin, disabled default, aggregate-only preview and no delivery passed");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
