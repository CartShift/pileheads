"use strict";
// Reactions are cosmetic, never a room snapshot or a game command.
const kinds=new Set(["fire","wow","laugh","ouch","gg"]);
const object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const int=value=>Number.isSafeInteger(value)&&value>=0;
function isReaction(value){
  return object(value)&&typeof value.id==="string"&&value.id.length>0&&
    int(value.seat)&&kinds.has(value.kind)&&int(value.at);
}
function isReactionResponse(value,code){
  return object(value)&&value.ok===true&&value.code===code&&isReaction(value.reaction);
}
function sameReactionScope(original,current){
  return original.epoch===current.epoch&&original.code===current.code&&original.round===current.round;
}
module.exports={isReaction,isReactionResponse,sameReactionScope};
