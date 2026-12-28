"use strict";
// Strangers never see typed text from each other. Quick Play names come from
// this closed list, so there is nothing to moderate and nothing personal to leak.
const FIRST=Object.freeze(["Brave","Breezy","Cosmic","Dizzy","Fancy","Jolly","Lucky","Mellow","Mighty","Nifty","Peppy","Quick","Rowdy","Sneaky","Snappy","Sunny","Swift","Turbo","Wild","Zesty"]);
const SECOND=Object.freeze(["Badger","Biscuit","Cactus","Comet","Falcon","Gecko","Koala","Lemon","Mango","Moose","Noodle","Otter","Panda","Pickle","Pirate","Robot","Taco","Tiger","Waffle","Walrus"]);
const pick=(list,random)=>list[Math.floor(random()*list.length)];
const tableName=(random=Math.random)=>pick(FIRST,random)+" "+pick(SECOND,random);
function isTableName(value){
 if(typeof value!=="string")return false;
 const [a,b,extra]=value.split(" ");
 return extra===undefined&&FIRST.includes(a)&&SECOND.includes(b);
}
module.exports={FIRST,SECOND,tableName,isTableName};
