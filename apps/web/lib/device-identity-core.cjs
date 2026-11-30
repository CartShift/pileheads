"use strict";
const KEY="pileheads-device-identity-v1";
const PORTRAITS=Object.freeze([
 {id:"ten",name:"The Ten",asset:"/stack-media/universe/character-ten-victory.webp",needed:0},
 {id:"three",name:"The Chef",asset:"/stack-media/universe/character-three-chef.webp",needed:1},
 {id:"cool",name:"Keep Cool",asset:"/stack-media/universe/state-defeat-keep-cool.webp",needed:3},
 {id:"explorer",name:"The Explorer",asset:"/stack-media/universe/state-explorer-lost.webp",needed:9}
]);
const TITLES=Object.freeze([
 {id:"rookie",name:"Rookie",needed:0},{id:"student",name:"Academy Student",needed:1},
 {id:"tactician",name:"Table Tactician",needed:3},{id:"master",name:"Academy Master",needed:9}
]);
function available(items,count){return items.filter(item=>item.needed<=count)}
function decode(raw,count){
 let data=null;try{data=JSON.parse(raw||"null")}catch{}
 const portrait=available(PORTRAITS,count).find(x=>data?.version===1&&x.id===data.portrait)||PORTRAITS[0];
 const title=available(TITLES,count).find(x=>data?.version===1&&x.id===data.title)||TITLES[0];
 return {version:1,portrait:portrait.id,title:title.id};
}
function accountTitle(achievements){
 const earned=new Set(Array.isArray(achievements)?achievements.filter(a=>a?.unlocked===true).map(a=>a.id):[]);
 return earned.has("century")?"Century Club":earned.has("veteran")?"Table Veteran":earned.has("regular")?"Table Regular":earned.has("first-stack")?"First Stack":"Rookie";
}
module.exports={KEY,PORTRAITS,TITLES,available,decode,accountTitle};
