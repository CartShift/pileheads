"use strict";

// Pure planning guard. Not imported by runtime; never performs I/O or sends mail.
const WORKFLOWS = Object.freeze({
  deck_update: Object.freeze({channel:"email", purpose:"deck_updates", launch:false}),
  deck_launch: Object.freeze({channel:"email", purpose:"deck_updates", launch:true}),
  welcome: Object.freeze({channel:"email", purpose:"lifecycle", deferred:true}),
  win_back: Object.freeze({channel:"email", purpose:"lifecycle", deferred:true}),
  first_game: Object.freeze({channel:"in_game", purpose:"local_ux", deferred:true}),
  friend_invite: Object.freeze({channel:"share", purpose:"user_initiated", deferred:true}),
  weekly_digest: Object.freeze({channel:"admin", purpose:"aggregate", deferred:true}),
  social_post: Object.freeze({channel:"social", purpose:"approved_content", deferred:true}),
});

const result=(decision,reason)=>Object.freeze({decision,reason});
const deny=reason=>result("deny",reason);

// Only explicit true/false facts are accepted. Missing consent or unknown
// suppression state is a denial, even in dry-run. No personal data in this API.
function planDelivery(workflowId, facts) {
  if(typeof workflowId!=="string"||!Object.hasOwn(WORKFLOWS,workflowId))return deny("unknown_workflow");
  const workflow=WORKFLOWS[workflowId];
  if(workflow.deferred)return deny("not_implemented");
  if(!facts||typeof facts!=="object"||Array.isArray(facts))return deny("invalid_facts");
  const required=["enabled","approved","confirmedDeckConsent","suppressed","withinBudget","withinFrequency","dryRun","commercialReady"];
  if(Object.keys(facts).length!==required.length||required.some(k=>!Object.hasOwn(facts,k)||typeof facts[k]!=="boolean"))return deny("invalid_facts");
  if(!facts.enabled)return deny("disabled");
  if(!facts.approved)return deny("not_approved");
  if(!facts.confirmedDeckConsent)return deny("consent_required");
  if(facts.suppressed)return deny("suppressed");
  if(!facts.withinBudget)return deny("budget_exhausted");
  if(!facts.withinFrequency)return deny("frequency_limit");
  if(workflow.launch&&!facts.commercialReady)return deny("commerce_not_ready");
  if(!facts.dryRun)return deny("live_delivery_not_implemented");
  return result("preview","eligible_for_dry_run");
}

module.exports={WORKFLOWS,planDelivery};
