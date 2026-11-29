"use strict";
const assert=require("node:assert/strict");
const {WORKFLOWS,planDelivery}=require("../scripts/marketing-policy.cjs");

const facts=Object.freeze({
  enabled:true,approved:true,confirmedDeckConsent:true,suppressed:false,
  withinBudget:true,withinFrequency:true,dryRun:true,commercialReady:false
});
const check=(id,changes,decision,reason)=>{
  assert.deepEqual(planDelivery(id,{...facts,...changes}),{decision,reason});
};
check("deck_update",{},"preview","eligible_for_dry_run");
check("deck_launch",{},"deny","commerce_not_ready");
check("deck_launch",{commercialReady:true},"preview","eligible_for_dry_run");
for(const [field,value,reason] of [
  ["enabled",false,"disabled"],["approved",false,"not_approved"],
  ["confirmedDeckConsent",false,"consent_required"],["suppressed",true,"suppressed"],
  ["withinBudget",false,"budget_exhausted"],["withinFrequency",false,"frequency_limit"],
  ["dryRun",false,"live_delivery_not_implemented"]
])check("deck_update",{[field]:value},"deny",reason);
for(const field of Object.keys(facts)){
  const incomplete={...facts};delete incomplete[field];
  assert.equal(planDelivery("deck_update",incomplete).reason,"invalid_facts");
  check("deck_update",{[field]:"true"},"deny","invalid_facts");
}
check("deck_update",{email:"test@example.invalid"},"deny","invalid_facts");
check("deck_update",{confirmedDeckConsent:false,suppressed:true},"deny","consent_required");
for(const id of ["welcome","win_back","first_game","friend_invite","weekly_digest","social_post"])check(id,{},"deny","not_implemented");
for(const id of ["__proto__","constructor","missing",null])check(id,{},"deny","unknown_workflow");
for(const invalid of [null,[],true,"yes",{}])assert.equal(planDelivery("deck_update",invalid).decision,"deny");
assert.ok(Object.isFrozen(WORKFLOWS)&&Object.isFrozen(WORKFLOWS.deck_update));
assert.ok(Object.isFrozen(planDelivery("deck_update",facts)));
console.log("Marketing policy: dry-run only, fail-closed eligibility, purpose isolation and commerce gate passed");
