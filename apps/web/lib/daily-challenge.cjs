"use strict";
const {DRILLS}=require("./practice-drills.cjs");
const KEY="pileheads-daily-challenge-v1";
const DAY=86400000;
function challengeFor(now){
 if(!Number.isFinite(now))throw Error("invalid_date");
 const date=new Date(now).toISOString().slice(0,10),day=Math.floor(now/DAY);
 const index=((day%DRILLS.length)+DRILLS.length)%DRILLS.length;
 return {date,id:DRILLS[index].id};
}
function completed(raw,date){return typeof raw==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&raw===date;}
function share(date){
 if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error("invalid_date");
 return {title:"PILEHEADS",text:"I completed the PILEHEADS daily challenge ("+date+" UTC). Try the next move!",url:"https://pileheads.com/play?utm_source=player_share&utm_medium=referral&utm_campaign=playtest#solo-table"};
}
module.exports={KEY,challengeFor,completed,share};
