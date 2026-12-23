"use strict";
const assert=require("node:assert/strict"),{createHandler}=require("../api/growth");
(async()=>{
 const env={VERCEL:"1",VERCEL_ENV:"production",PILEHEAD_GROWTH_DATABASE_URL:"test-only",PILEHEAD_GROWTH_PRIVACY_URL:"https://pileheads.com/privacy",PILEHEAD_GROWTH_NOTICE_VERSION:"v1",PILEHEAD_WAITLIST_FROM:"test@example.invalid",RESEND_API_KEY:"test-only"};
 const queries=[],sent=[];let outcome="claimed";
 const db=async(sql,params)=>{
  queries.push([sql,params]);
  if(sql.includes("to_regprocedure"))return [{ready:true}];
  if(sql.startsWith("SELECT public.pileheads_claim_waitlist"))return [{outcome}];
  throw Error("Unexpected SQL");
 };
 const handler=createHandler({env,db,mail:async(_,email)=>sent.push(email)});
 async function request(){
  let status,body;
  await handler({method:"POST",headers:{origin:"https://pileheads.com","content-type":"application/json","x-vercel-forwarded-for":"192.0.2.1"},body:{action:"waitlist_request",email:"test@example.invalid",noticeVersion:"v1",consent:true}},{setHeader(){},status(s){status=s;return this;},json(b){body=b;return this;}});
  return {status,body};
 }
 const accepted={status:202,body:{ok:true}};
 assert.deepEqual(await request(),accepted);assert.equal(sent.length,1);
 for(const state of ["inert","paused"]){outcome=state;assert.deepEqual(await request(),accepted);assert.equal(sent.length,1);}
 outcome="throttled";assert.equal((await request()).status,429);
 assert.equal(queries.filter(([sql])=>sql.includes("INSERT INTO pileheads_growth_quota")).length,0,"guard owns quota atomically");
 const claim=queries.find(([sql])=>sql.includes("SELECT public.pileheads_claim_waitlist"));
 assert.match(claim[1][4],/^[a-f0-9]{64}$/);assert.notEqual(claim[1][4],"192.0.2.1");
 assert.ok(!JSON.stringify(queries).includes("192.0.2.1"));
 console.log("PASS waitlist guard API: uniform response, IP HMAC, capped mail, no double quota");
})().catch(e=>{console.error(e);process.exitCode=1});
