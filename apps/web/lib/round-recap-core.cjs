"use strict";
// Only summarize the completed, public game projection. No XP inference.
function roundRecap(input){
 if(!input||input.phase!=="over"||input.drill||!Number.isInteger(input.players)||input.players<2||input.players>5||!Number.isInteger(input.me)||input.me<0||input.me>=input.players||!Array.isArray(input.finishedOrder)||!Number.isInteger(input.loser)||input.loser<0||input.loser>=input.players)return null;
 const order=input.finishedOrder.includes(input.loser)?[...input.finishedOrder]:[...input.finishedOrder,input.loser];
 if(order.length!==input.players||new Set(order).size!==input.players||order.some(seat=>!Number.isInteger(seat)||seat<0||seat>=input.players)||order[order.length-1]!==input.loser)return null;
 if(!Number.isSafeInteger(input.moves)||input.moves<0||!Number.isSafeInteger(input.ashesCount)||input.ashesCount<0||!Number.isInteger(input.bots)||input.bots<0||input.bots>=input.players)return null;
 if(input.mode!=="local"&&input.mode!=="online")return null;
 const mode=input.mode==="local"?"Bot match":input.publicMatch?"Quick Play":input.bots>0?"Private · mixed table":"Private · human table";
 return {place:order.indexOf(input.me)+1,players:input.players,moves:input.moves,ashesCount:input.ashesCount,mode};
}
module.exports={roundRecap};
