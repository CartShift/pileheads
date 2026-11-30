"use strict";
// Candidate G6 math, NOT a runtime ranked endpoint. Inputs must later come
// from locked, authenticated final tournament records.
const VERSION=1,START=1000,K=32;
function ratingPair(a,b,score){
 if(![a,b].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=10000)||![0,0.5,1].includes(score))throw Error("invalid rating input");
 const expected=1/(1+Math.pow(10,(b-a)/400));
 const raw=K*(score-expected);
 const rounded=Math.sign(raw)*Math.round(Math.abs(raw));
 const delta=Math.max(-a,b-10000,Math.min(10000-a,b,rounded));
 return {version:VERSION,ratings:[a+delta,b-delta],deltas:[delta===0?0:delta,delta===0?0:-delta]};
}
function outcome(input){
 if(!input||input.ranked!==true||input.publicMatch!==true||input.withdrawn||input.humans!==2||input.players!==2||input.roundLimit!==3||input.completedRounds!==3||!Array.isArray(input.seats)||input.seats.length!==2)return null;
 const [a,b]=input.seats;
 if(!a||!b||a.seat!==0||b.seat!==1||![a.points,b.points,a.wins,b.wins].every(n=>Number.isInteger(n)&&n>=0&&n<=3)||a.points+b.points!==3||a.wins+b.wins!==3||a.points!==a.wins||b.points!==b.wins)return null;
 return a.points>b.points?1:a.points<b.points?0:0.5;
}
module.exports={VERSION,START,K,ratingPair,outcome};
