"use strict";
// Editorial character copy is separate from rules and committed move labels.
const CHARACTERS=Object.freeze({
 reset:Object.freeze({name:"The fresh starter",bio:"A clean slate is always a good idea.",quip:"Fresh start."}),
 ghost:Object.freeze({name:"The quiet wildcard",bio:"Here, gone, and never quite out of the picture.",quip:"Still here."}),
 "down-five":Object.freeze({name:"Downer Five",bio:"The resident pessimist. Always bringing the mood down.",quip:"Keep it low."}),
 skip:Object.freeze({name:"The impatient one",bio:"Waiting is somebody else's problem.",quip:"Moving on."}),
 burn:Object.freeze({name:"The dramatic one",bio:"Never does anything halfway.",quip:"Going out in flames."}),
 dump:Object.freeze({name:"The troublemaker",bio:"Always happy to share the chaos.",quip:"A little gift."})
});
function characterFor(id){return typeof id==="string"&&Object.hasOwn(CHARACTERS,id)?CHARACTERS[id]:null;}
function characterQuip(kind,label){
 if(kind==="dump"&&label==="COUNTER DUMP")return "Return to sender.";
 if(kind==="under")return label==="1–5"?CHARACTERS["down-five"].quip:null;
 if(!["reset","ghost","skip","burn","dump"].includes(kind))return null;
 return characterFor(kind)?.quip??null;
}
module.exports={characterFor,characterQuip};
