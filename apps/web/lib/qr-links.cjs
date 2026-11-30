"use strict";
// Printed URLs are permanent contracts. Never include a purchaser secret in a URL.
const QR=Object.freeze({
 packaging:Object.freeze({path:"/try",source:"packaging_qr",legacy:"community"}),
 community:Object.freeze({path:"/join",source:"community_card",legacy:"community"}),
 retail:Object.freeze({path:"/qr/retail",source:"retail_partner",legacy:"community"}),
 creator:Object.freeze({path:"/qr/creator",source:"creator_qr",legacy:"creator"})
});
function entry(key){return Object.hasOwn(QR,key)?QR[key]:null}
function byPath(path){return Object.values(QR).find(v=>v.path===path)||null}
function playLink(key){
 const item=entry(key);if(!item)throw Error("unknown QR entry");
 const p=new URLSearchParams({utm_source:item.legacy,utm_medium:item.legacy==="creator"?"creator":"community",utm_campaign:"launch"});
 return "/play?"+p.toString();
}
function publicUrl(key){const item=entry(key);if(!item)throw Error("unknown QR entry");return "https://pileheads.com"+item.path}
module.exports={QR,entry,byPath,playLink,publicUrl};
