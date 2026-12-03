"use strict";

const {pileheadEdition}=require("./pilehead-edition.cjs");
const PUBLIC_PLAY_URL = "https://pileheads.com/play?utm_source=player_share&utm_medium=referral&utm_campaign=round_result";

// Construct a small allowlisted payload. Never serialize the room or game,
// display names, hidden cards, seed, round identifier or current location.
function resultShare({phase, kind, players, drill = false, moves}) {
  if (drill || phase !== "over" || !Number.isInteger(players) || players < 2 || players > 5) return null;
  const lines = {
    first: "First out! The pile didn't get me.",
    escaped: "I escaped the pile!",
    loss: "I'm the PILEHEAD. Rematch, anyone?"
  };
  if (!Object.hasOwn(lines,kind)) return null;
  const edition=pileheadEdition(kind,moves);
  const headline=edition?edition.headline.join(" · ").replace(/([^.!?])$/,"$1.")+" ":lines[kind]+" ";
  return {title:"PILEHEADS",text:headline+(kind==="loss"?"Revenge pending. Challenge me to another game! ":"Think you can beat me? ")+"Good friends. Bad moves. Play PILEHEADS.",url:PUBLIC_PLAY_URL};
}
// Share only the caller's final position, never another player's name or room.
function tournamentShare({rank,players,rounds,final,complete,sharedFirst=false}){
 if(final!==true||complete!==true||![3,5,10].includes(rounds)||!Number.isInteger(players)||players<2||players>5||!Number.isInteger(rank)||rank<1||rank>players)return null;
 const result=rank===1?(sharedFirst?"Shared first place!":"I won the tournament!"):"I finished #"+rank+" of "+players+".";
 return {title:"PILEHEADS",text:result+" "+rounds+" rounds of PILEHEADS. Challenge me to another table!",url:PUBLIC_PLAY_URL};
}
// Explicit, optional share: only an allowlisted character name, no events or identifiers.
function signatureShare(id){
 const character=require("./card-personality.cjs").characterFor(id);
 if(!character)return null;
 return {title:"PILEHEADS",text:"My PILEHEADS round signature: "+character.name+". "+character.quip+" Find your Pilehead!",url:PUBLIC_PLAY_URL};
}
module.exports = {resultShare,tournamentShare,signatureShare,PUBLIC_PLAY_URL};
