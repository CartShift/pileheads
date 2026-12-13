"use strict";
// This is a current-table score, not account history or a skill rating.
function headToHead(score,me){
 if(!score||score.trackedFrom!==1||!Number.isSafeInteger(score.completedRounds)||score.completedRounds<2||
 !Array.isArray(score.seats)||score.seats.length!==2||!Number.isSafeInteger(me)||me<0)return null;
 const [a,b]=score.seats;
 if(![a,b].every(row=>row&&Number.isSafeInteger(row.seat)&&row.seat>=0&&Number.isSafeInteger(row.wins)&&row.wins>=0)||
 a.seat===b.seat||a.wins+b.wins!==score.completedRounds)return null;
 const own=a.seat===me?a:b.seat===me?b:null;
 if(!own)return null;
 const other=own===a?b:a;
 return {ownWins:own.wins,otherWins:other.wins,rounds:score.completedRounds,status:own.wins===other.wins?"All square":own.wins>other.wins?"You're ahead":"Time for a comeback"};
}
module.exports={headToHead};
