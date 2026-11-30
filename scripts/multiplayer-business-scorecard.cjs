"use strict";
// Aggregate-only offline planning helper. Never accepts identities or event rows.
const fs = require("node:fs");
const counts = ["weeklyHumanPlayers","humanStarted","humanCompleted","humanResolved","technicalFailures","rematchEligible","rematches","d7Eligible","d7Returned","queueResolved","queueMatched","inviteEntries","inviteJoined"];
const waits = ["matchedWaitP50Seconds","matchedWaitP90Seconds"];
const keys = [...counts,...waits,"weekStart","coverage"];
function validate(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k=>!keys.includes(k))) throw Error("invalid aggregate fields");
  const {weekStart,coverage}=input;
  if (typeof weekStart!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) throw Error("invalid weekStart");
  const date=new Date(weekStart+"T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==weekStart || date.getUTCDay()!==1) throw Error("weekStart must be a Monday UTC");
  if (!["manual_observed","approved_measured","unknown"].includes(coverage)) throw Error("invalid coverage");
  const normalized={weekStart,coverage};
  for (const k of [...counts,...waits]) {
    const n=input[k]??null;
    if (n!==null && (typeof n!=="number" || !Number.isFinite(n) || n<0 || (counts.includes(k)&&!Number.isSafeInteger(n)))) throw Error("invalid "+k);
    normalized[k]=n;
  }
  const v=normalized;
  for (const [a,b] of [["humanCompleted","humanStarted"],["humanCompleted","humanResolved"],["humanResolved","humanStarted"],["technicalFailures","humanResolved"],["rematchEligible","humanCompleted"],["rematches","rematchEligible"],["d7Returned","d7Eligible"],["queueMatched","queueResolved"],["inviteJoined","inviteEntries"],["matchedWaitP50Seconds","matchedWaitP90Seconds"]]) {
    if(v[a]!==null && v[b]!==null && v[a]>v[b]) throw Error(a+" exceeds "+b);
  }
  if(v.humanCompleted!==null&&v.technicalFailures!==null&&v.humanResolved!==null&&v.humanCompleted+v.technicalFailures>v.humanResolved) throw Error("inconsistent terminal outcomes");
  if(v.queueMatched===0&&waits.some(k=>v[k]!==null)) throw Error("wait percentiles require matches");
  return v;
}
const ratio=(a,b)=>a===null||b===null||b===0?null:a/b;
const check=(value,threshold,direction="min")=>value===null?"unknown":(direction==="min"?value>=threshold:value<=threshold)?"met":"below_target";
const aggregate=checks=>Object.values(checks).includes("below_target")?"hold":Object.values(checks).includes("unknown")?"insufficient_evidence":"one_week_targets_met";
function scorecard(input) {
  const v=validate(input);
  const metrics={weeklyHumanPlayers:v.weeklyHumanPlayers,completionRate:ratio(v.humanCompleted,v.humanStarted),rematchRate:ratio(v.rematches,v.rematchEligible),d7Rate:ratio(v.d7Returned,v.d7Eligible),reliability:v.technicalFailures===null||!v.humanResolved?null:1-v.technicalFailures/v.humanResolved,matchRate:ratio(v.queueMatched,v.queueResolved),inviteEntryJoinRate:ratio(v.inviteJoined,v.inviteEntries),unresolvedRounds:v.humanStarted===null||v.humanResolved===null?null:v.humanStarted-v.humanResolved,matchedWaitP50Seconds:v.matchedWaitP50Seconds,matchedWaitP90Seconds:v.matchedWaitP90Seconds};
  const community={sample:check(v.humanStarted,100),completion:check(metrics.completionRate,.8),rematchSample:check(v.rematchEligible,50),rematch:check(metrics.rematchRate,.4),retentionSample:check(v.d7Eligible,50),retention:check(metrics.d7Rate,.15),reliabilitySample:check(v.humanResolved,100),reliability:check(metrics.reliability,.99)};
  const liquidity={sample:check(v.queueResolved,100),matchRate:check(metrics.matchRate,.8),p50:check(v.matchedWaitP50Seconds,30,"max"),p90:check(v.matchedWaitP90Seconds,90,"max")};
  const decision=checks=>v.coverage==="unknown"?"insufficient_evidence":aggregate(checks);
  return {input:v,metrics,community:{checks:community,decision:decision(community)},liquidity:{checks:liquidity,decision:decision(liquidity)},limitations:["One observed week only; no rollout authorization.","No population or causal inference. Same-cohort definitions and completeness must be independently verified.","Peak/off-peak, two-week consistency, legal, safety, and live release gates require separate review."]};
}
function compareWeeks(first,second) {
  const a=scorecard(first),b=scorecard(second);
  const gap=Date.parse(b.input.weekStart)-Date.parse(a.input.weekStart);
  if(gap!==7*86400000)throw Error("weeks must be consecutive and chronological");
  const comparable=a.input.coverage===b.input.coverage&&a.input.coverage!=="unknown";
  const gate=k=>!comparable?"insufficient_evidence":([a[k].decision,b[k].decision].includes("hold")?"hold":([a[k].decision,b[k].decision].every(d=>d==="one_week_targets_met")?"two_week_targets_met":"insufficient_evidence"));
  return {first:a,second:b,comparable,community:gate("community"),liquidity:gate("liquidity"),limitations:["Matching coverage labels do not establish identical cohorts or collection completeness.","No automatic activation; review peak/off-peak separately and require safety and technical acceptance."]};
}
if(require.main===module){
  try{
    if(![3,4].includes(process.argv.length))throw Error("usage: node scripts/multiplayer-business-scorecard.cjs <aggregate-json> [next-week-json]");
    const inputs=process.argv.slice(2).map(p=>JSON.parse(fs.readFileSync(p,"utf8")));
    console.log(JSON.stringify(inputs.length===2?compareWeeks(...inputs):scorecard(inputs[0]),null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={scorecard,compareWeeks};
