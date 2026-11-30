"use strict";
const KEY="pileheads-academy-v1";
function normalize(value){return Array.isArray(value)?["snap","slam","counter"].filter(id=>value.includes(id)):[]}
function achieved(id,startMove,events){
 const kind=id==="snap"?"followup":id==="slam"?"slam":id==="counter"?"counter-dump":null;
 return !!kind&&Number.isSafeInteger(startMove)&&startMove>=0&&Array.isArray(events)&&events.some(e=>e&&e.type===kind&&e.seat===0&&Number.isSafeInteger(e.move)&&e.move>startMove);
}
function decode(raw){try{const data=JSON.parse(raw||"null");return data?.version===1?normalize(data.completed):[]}catch{return []}}
function encode(completed){return JSON.stringify({version:1,completed:normalize(completed)})}
module.exports={KEY,normalize,achieved,decode,encode};
