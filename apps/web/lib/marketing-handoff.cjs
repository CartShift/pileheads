"use strict";
const {SOURCES,MEDIUMS,CAMPAIGNS}=require("./growth-attribution.cjs");
function parseHandoff(text,now=Date.now()){
 if(typeof text!=="string"||text.length>6000)throw Error("Invalid handoff");
 const p=JSON.parse(text),keys=["schema","workflow","title","content","source","medium","campaign","scheduledFor","creativeFingerprint"];
 if(!p||Array.isArray(p)||typeof p!=="object"||Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k))||p.schema!=="pileheads-marketing-handoff-v1"||p.workflow!=="social_post"||typeof p.title!=="string"||!p.title.trim()||p.title.length>100||/[\r\n]/.test(p.title)||typeof p.content!=="string"||!p.content.trim()||p.content.length>1600||!SOURCES.includes(p.source)||!MEDIUMS.includes(p.medium)||!CAMPAIGNS.includes(p.campaign)||typeof p.creativeFingerprint!=="string"||!/^[a-f0-9]{64}$/.test(p.creativeFingerprint)||typeof p.scheduledFor!=="string")throw Error("Invalid handoff");
 const date=Date.parse(p.scheduledFor);
 if(!Number.isFinite(date)||new Date(date).toISOString()!==p.scheduledFor||date<=now||date>now+366*86400000)throw Error("Invalid date");
 return p;
}
module.exports={parseHandoff};
