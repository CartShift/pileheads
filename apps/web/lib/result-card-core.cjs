"use strict";
const {pileheadEdition}=require("./pilehead-edition.cjs");
function resultCard(input){
 if(!input||input.phase!=="over"||input.drill||typeof input.kind!=="string"||!["first","escaped","loss"].includes(input.kind)||
   !Number.isInteger(input.players)||input.players<2||input.players>5||!Number.isSafeInteger(input.moves)||input.moves<0||input.moves>1000000)return null;
 return {kind:input.kind,headline:pileheadEdition(input.kind,input.moves).headline,players:input.players,moves:input.moves};
}
module.exports={resultCard};
