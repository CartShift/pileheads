"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const {outcome}=require("../apps/web/lib/ga4-auth.cjs");
test("account events require recent opted-in initiation, callback status and active profile",()=>{
  const now=1795900000000,started=String(now-1000);
  assert.equal(outcome("registered",started,true,true,now),"sign_up");
  assert.equal(outcome("success",started,true,true,now),"login");
  for(const status of ["failed","unavailable","forged",null])assert.equal(outcome(status,started,true,true,now),null);
  assert.equal(outcome("success",null,true,true,now),null);
  assert.equal(outcome("success",started,false,true,now),null);
  assert.equal(outcome("success",started,true,false,now),null);
  assert.equal(outcome("success",String(now-600001),true,true,now),null);
  assert.equal(outcome("success",String(now+1),true,true,now),null);
});
