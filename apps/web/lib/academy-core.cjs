"use strict";
const KEY="pileheads-academy-v1";
function normalize(value){return Array.isArray(value)?["snap","slam","counter","reset","ghost","down-five","skip","burn","dump"].filter(id=>value.includes(id)):[]}
function achieved(id,startMove,events){
 const action=["reset","ghost","under","skip","burn","dump"].includes(id)?id:null;
 const kind=id==="snap"?"followup":id==="slam"?"slam":id==="counter"?"counter-dump":action||id==="down-five"?"play":null;
 return !!kind&&Number.isSafeInteger(startMove)&&startMove>=0&&Array.isArray(events)&&events.some(e=>e&&e.type===kind&&(!action||e.action===action)&&(id!=="down-five"||e.rank===5)&&e.seat===0&&Number.isSafeInteger(e.move)&&e.move>startMove);
}
function decode(raw){try{const data=JSON.parse(raw||"null");return data?.version===1?normalize(data.completed):[]}catch{return []}}
function encode(completed){return JSON.stringify({version:1,completed:normalize(completed)})}
module.exports={KEY,normalize,achieved,decode,encode};
