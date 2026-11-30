"use strict";

const PUBLIC_PLAY_URL = "https://pileheads.com/play?utm_source=player_share&utm_medium=referral&utm_campaign=round_result";

// Construct a small allowlisted payload. Never serialize the room or game,
// display names, hidden cards, seed, round identifier or current location.
function resultShare({phase, kind, players, drill = false}) {
  if (drill || phase !== "over" || !Number.isInteger(players) || players < 2 || players > 5) return null;
  const lines = {
    first: "First out! The pile didn't get me.",
    escaped: "I escaped the pile!",
    loss: "I'm the PILEHEAD. Rematch, anyone?"
  };
  if (!Object.hasOwn(lines,kind)) return null;
  return {title:"PILEHEADS",text:lines[kind]+" Good friends. Bad moves. Play PILEHEADS.",url:PUBLIC_PLAY_URL};
}
// Share only the caller's final position, never another player's name or room.
function tournamentShare({rank,players,rounds,final,complete,sharedFirst=false}){
 if(final!==true||complete!==true||![3,5,10].includes(rounds)||!Number.isInteger(players)||players<2||players>5||!Number.isInteger(rank)||rank<1||rank>players)return null;
 const result=rank===1?(sharedFirst?"Shared first place!":"I won the tournament!"):"I finished #"+rank+" of "+players+".";
 return {title:"PILEHEADS",text:result+" "+rounds+" rounds of PILEHEADS. Challenge me to another table!",url:"https://pileheads.com/play?utm_source=player_share&utm_medium=referral&utm_campaign=tournament_result"};
}
module.exports = {resultShare,tournamentShare,PUBLIC_PLAY_URL};
