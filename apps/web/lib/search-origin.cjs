"use strict";
// Conservative, coarse search-origin classification. No raw referrer, query,
// search engine name or user identifier leaves this function.
const LANDINGS=new Set(["/","/play","/how-to-play","/deck","/strategy","/guides/shithead-vs-pileheads","/guides/shithead-card-game-rules","/play-with-friends"]);
const SEARCH_HOSTS=new Set(["google.com","www.google.com","google.de","www.google.de","google.co.uk","www.google.co.uk","google.fr","www.google.fr","google.co.il","www.google.co.il","bing.com","www.bing.com","duckduckgo.com","www.duckduckgo.com","search.yahoo.com","search.brave.com","www.ecosia.org","ecosia.org"]);
function eligibleSearchLanding(pathname,search){
 if(typeof pathname!=="string"||!LANDINGS.has(pathname.replace(/\/+$/,"")||"/"))return false;
 const markers=new Set(["gclid","dclid","wbraid","gbraid","msclkid","fbclid","ttclid","yclid","room","qr_campaign","token"]);
 for(const key of new URLSearchParams(search).keys()){
  const k=key.toLowerCase();if(k.startsWith("utm_")||markers.has(k))return false;
 }
 return true;
}
function likelySearchOrigin(referrer,pathname,search){
 if(!eligibleSearchLanding(pathname,search))return false;
 try{const u=new URL(referrer);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&SEARCH_HOSTS.has(u.hostname);}
 catch{return false;}
}
module.exports={eligibleSearchLanding,likelySearchOrigin};
