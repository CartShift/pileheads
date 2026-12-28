"use strict";
// One casual player card. It fills on this device from the first finished round
// and can be saved to an account by explicit choice. Every value is reported by
// the browser, so it is a personal collection and never a rank or rating.
const Trophies=require("./local-trophies-core.cjs");
const KEY="pileheads-player-card-v1";
const ROUND_POINTS=10,TROPHY_POINTS=20,MAX_ROUNDS=100000,MAX_STAMPS=9,RECENT=12;
const PORTRAITS=Object.freeze([
 {id:"ten",name:"The Ten",asset:"/stack-media/universe/character-ten-victory.webp",level:1,stamps:0},
 {id:"three",name:"The Chef",asset:"/stack-media/universe/character-three-chef.webp",level:2,stamps:1},
 {id:"cool",name:"Keep Cool",asset:"/stack-media/universe/state-defeat-keep-cool.webp",level:3,stamps:3},
 {id:"explorer",name:"The Explorer",asset:"/stack-media/universe/state-explorer-lost.webp",level:5,stamps:9}
]);
const TITLES=Object.freeze([
 {id:"rookie",name:"Rookie"},
 ...Trophies.TROPHIES.map(t=>({id:t.id,name:t.name,trophy:t.id})),
 {id:"student",name:"Academy Student",stamps:1},
 {id:"tactician",name:"Table Tactician",stamps:3},
 {id:"master",name:"Academy Master",stamps:9}
]);
const TROPHY_IDS=Object.freeze(Trophies.TROPHIES.map(t=>t.id));
const whole=(v,max)=>Number.isSafeInteger(v)&&v>0?Math.min(v,max):0;
const known=(items,id)=>items.some(i=>i.id===id)?id:null;
/** null portrait or title means "show the best one I have earned". */
function normalize(x){
 const rounds=whole(x?.rounds,MAX_ROUNDS);
 return {version:1,off:x?.off===true,rounds,firsts:Math.min(rounds,whole(x?.firsts,MAX_ROUNDS)),stamps:whole(x?.stamps,MAX_STAMPS),
  trophies:Array.isArray(x?.trophies)?TROPHY_IDS.filter(id=>x.trophies.includes(id)):[],
  portrait:known(PORTRAITS,x?.portrait),title:known(TITLES,x?.title),styled:x?.styled===true,
  recent:Array.isArray(x?.recent)?x.recent.filter(k=>typeof k==="string"&&k.length<=64).slice(-RECENT):[]};
}
function decode(raw){
 try{const x=JSON.parse(raw||"null");if(x?.version===1)return normalize(x)}catch{}
 return normalize(null);
}
const points=card=>card.rounds*ROUND_POINTS+card.trophies.length*TROPHY_POINTS;
// Level L starts at 10*(L*L-1): 0, 30, 80, 150, 240... A first win reaches level 2.
const levelStart=level=>10*(level*level-1);
function levelFor(total){let level=Math.max(1,Math.floor(Math.sqrt(total/10+1)));while(levelStart(level+1)<=total)level++;while(levelStart(level)>total)level--;return level}
const portraitOpen=(card,item,level)=>level>=item.level||(item.stamps>0&&card.stamps>=item.stamps);
const titleOpen=(card,item)=>item.id==="rookie"||(item.trophy?card.trophies.includes(item.trophy):card.stamps>=item.stamps);
function view(card){
 const total=points(card),level=levelFor(total),start=levelStart(level),next=levelStart(level+1);
 const portraits=PORTRAITS.map(p=>({...p,open:portraitOpen(card,p,level)})),titles=TITLES.map(t=>({...t,open:titleOpen(card,t)}));
 const pick=(items,id)=>items.find(i=>i.id===id&&i.open);
 return {points:total,level,into:total-start,span:next-start,toNext:next-total,portraits,titles,
  portrait:pick(portraits,card.portrait)||portraits.findLast(p=>p.open),
  title:pick(titles,card.title)||titles.filter(t=>t.open&&t.trophy).at(-1)||titles.findLast(t=>t.open)};
}
/** Count one finished round. The key makes reloads and repeated renders inert. */
function record(card,{key,first,unlocked=[]}){
 const earned=TROPHY_IDS.filter(id=>(unlocked.includes(id)||(first&&id==="first-out"))&&!card.trophies.includes(id));
 if(card.off||typeof key!=="string"||!key||card.recent.includes(key))return {card,unlocked:[],finished:false};
 return {finished:true,unlocked:earned,card:normalize({...card,rounds:card.rounds+1,firsts:card.firsts+(first?1:0),trophies:[...card.trophies,...earned],recent:[...card.recent,key]})};
}
/** One committed move in a bot match. */
function advanceLocal(card,previous,next){
 if(card.off)return {card,unlocked:[],finished:false};
 const seen=Trophies.observe(previous,next);
 if(previous?.phase==="play"&&next?.phase==="over"&&previous.seed===next.seed&&next.moves===previous.moves+1)
  return record(card,{key:"local:"+next.seed,first:next.finishedOrder?.[0]===0,unlocked:seen});
 const unlocked=seen.filter(id=>!card.trophies.includes(id));
 return {finished:false,unlocked,card:unlocked.length?normalize({...card,trophies:[...card.trophies,...unlocked]}):card};
}
/** Same rule as the server: keep the larger count and every trophy. */
function merge(local,remote){
 const mine=normalize(local),saved=normalize(remote);
 return normalize({...mine,rounds:Math.max(mine.rounds,saved.rounds),firsts:Math.max(mine.firsts,saved.firsts),stamps:Math.max(mine.stamps,saved.stamps),
  trophies:[...mine.trophies,...saved.trophies],portrait:mine.styled?mine.portrait:saved.portrait,title:mine.styled?mine.title:saved.title});
}
const payload=card=>({rounds:card.rounds,firsts:card.firsts,stamps:card.stamps,trophies:card.trophies,portrait:card.portrait,title:card.title});
const isEmpty=card=>card.rounds===0&&card.trophies.length===0;
module.exports={KEY,ROUND_POINTS,TROPHY_POINTS,MAX_ROUNDS,MAX_STAMPS,PORTRAITS,TITLES,TROPHIES:Trophies.TROPHIES,TROPHY_IDS,decode,normalize,points,levelFor,levelStart,view,record,advanceLocal,merge,payload,isEmpty};
