"use strict";
// Editorial copy, not a reconstruction of individual moves. Stable across rerenders.
const EDITIONS={
 first:[["FIRST OUT!","The pile didn't get me."],["FIRST TO FREEDOM","The pile can wait."],["EARLY ESCAPE","First out. Case closed."]],
 escaped:[["I ESCAPED","THE PILE!"],["ESCAPE CONFIRMED","Not the Pilehead."],["FREE AT LAST","The pile stays behind."]],
 loss:[["I'M THE","PILEHEAD!"],["PILEHEAD OF THE DAY","The pile wins this round."],["REVENGE PENDING","One more round?"]]
};
function pileheadEdition(kind,moves){
 if(!Object.hasOwn(EDITIONS,kind)||!Number.isSafeInteger(moves)||moves<0)return null;
 const pair=EDITIONS[kind][moves%EDITIONS[kind].length];
 return {headline:[...pair]};
}
module.exports={pileheadEdition};
