export type CardTrophy="first-out"|"snap"|"slam"|"burn"|"counter"|"clean-win";
export type Card={version:1;off:boolean;rounds:number;firsts:number;stamps:number;trophies:string[];portrait:string|null;title:string|null;styled:boolean;recent:string[]};
export type CardPortrait={id:string;name:string;asset:string;level:number;stamps:number;open:boolean};
export type CardTitle={id:string;name:string;trophy?:string;stamps?:number;open:boolean};
export type CardView={points:number;level:number;into:number;span:number;toNext:number;portraits:CardPortrait[];titles:CardTitle[];portrait:CardPortrait;title:CardTitle};
export type CardGain={card:Card;unlocked:string[];finished:boolean};
export const CardCore=require("./player-card-core.cjs") as {
 KEY:string;ROUND_POINTS:number;TROPHY_POINTS:number;TROPHIES:{id:string;name:string;description:string}[];
 decode:(raw:string|null)=>Card;normalize:(value:unknown)=>Card;points:(card:Card)=>number;levelFor:(points:number)=>number;view:(card:Card)=>CardView;
 record:(card:Card,round:{key:string;first:boolean;unlocked?:string[]})=>CardGain;
 advanceLocal:(card:Card,previous:unknown,next:unknown)=>CardGain;merge:(local:Card,remote:unknown)=>Card;payload:(card:Card)=>object;isEmpty:(card:Card)=>boolean;
};
const Academy=require("./academy-core.cjs") as {KEY:string;decode:(raw:string|null)=>string[]};
const OldTrophies=require("./local-trophies-core.cjs") as {KEY:string;decode:(raw:string|null)=>{earned:string[]}};
const OldIdentity=require("./device-identity-core.cjs") as {KEY:string};
const CHANGED="pileheads-player-card",SAVE_INTENT="pileheads.card-save.v1";
const get=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};

/** Reads the card. Trophies and choices from the two earlier device panels carry over once. */
export function loadCard():Card{
 const raw=get(CardCore.KEY);
 let card=CardCore.decode(raw);
 if(raw===null){
  let old:{portrait?:string;title?:string}|null=null;
  try{old=JSON.parse(get(OldIdentity.KEY)||"null")}catch{}
  const chosen=!!old&&(old.portrait!=="ten"||old.title!=="rookie");
  card=CardCore.normalize({trophies:OldTrophies.decode(get(OldTrophies.KEY)).earned,...(chosen?{portrait:old?.portrait,title:old?.title,styled:true}:{})});
 }
 const stamps=Academy.decode(get(Academy.KEY)).length;
 return stamps>card.stamps?{...card,stamps}:card;
}
export function saveCard(card:Card):boolean{
 try{localStorage.setItem(CardCore.KEY,JSON.stringify(card))}catch{return false}
 window.dispatchEvent(new Event(CHANGED));return true;
}
/** Leaves an empty card in place, so the earlier panels are not imported again. */
export function clearCard(off=false){
 try{localStorage.removeItem(OldTrophies.KEY);localStorage.removeItem(OldIdentity.KEY)}catch{}
 return saveCard({...CardCore.normalize(null),off});
}
export function watchCard(listen:()=>void){
 window.addEventListener(CHANGED,listen);window.addEventListener("storage",listen);
 return()=>{window.removeEventListener(CHANGED,listen);window.removeEventListener("storage",listen)};
}
export function cardName(){return (get("stack-next-display-name")||"").trim().slice(0,24)}

async function post(body:object){
 const res=await fetch("/api/account",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("card_unavailable");
 return await res.json();
}
export type CardAccount={available:boolean;signedIn:boolean;privacyUrl:string|null};
export async function cardAccount():Promise<CardAccount>{
 const res=await fetch("/api/account",{credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("card_unavailable");
 const data=await res.json();
 return {available:data?.enabled===true&&data.playerCardAvailable===true,signedIn:data?.profile?.kind==="account",privacyUrl:typeof data?.privacyUrl==="string"?data.privacyUrl:null};
}
function adopt(remote:unknown){const merged={...CardCore.merge(loadCard(),remote),styled:false};saveCard(merged);return merged}
/** Explicit choice only: creates the account copy, then keeps both sides equal. */
export async function saveCardToAccount(){
 const result=await post({action:"card_save",confirm:true,card:CardCore.payload(loadCard())});
 if(result?.saved!==true)throw Error("card_unavailable");
 return adopt(result.card);
}
/** Refreshes an existing account copy. Sends nothing when the player never saved one. */
export async function syncCard():Promise<boolean>{
 const status=await post({action:"card_status"});
 if(status?.saved!==true)return false;
 const local=loadCard();
 if(local.off)return true;
 const merged=CardCore.merge(local,status.card);
 if(JSON.stringify(CardCore.payload(merged))===JSON.stringify(CardCore.payload(CardCore.normalize(status.card)))){adopt(status.card);return true}
 const result=await post({action:"card_sync",card:CardCore.payload(merged)});
 if(result?.saved!==true)return false;
 adopt(result.card);return true;
}
/** Starts Google sign-in after "Save with Google" and remembers that choice for 15 minutes. */
export async function signInToSaveCard(){
 const result=await post({action:"login"}),url=new URL(result.url);
 if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw Error("invalid sign-in destination");
 rememberCardSave();window.location.assign(url.href);
}
export function rememberCardSave(){try{sessionStorage.setItem(SAVE_INTENT,String(Date.now()+15*60*1000))}catch{}}
export function forgetCardSave(){try{sessionStorage.removeItem(SAVE_INTENT)}catch{}}
export function takeCardSave(){
 let until=0;try{until=Number(sessionStorage.getItem(SAVE_INTENT))}catch{}
 forgetCardSave();return until>Date.now();
}
