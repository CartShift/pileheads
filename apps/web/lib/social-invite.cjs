'use strict';
// Only the join capability is shareable, never player/session tokens or the current URL.
const ROOM=/^[A-Z0-9]{8}$/;
const TEXT='Think you can beat me? Join my PILEHEADS table. Free to play, no account needed.';
function challengeUrl(origin,code){
 if(!ROOM.test(code))throw Error('invalid room');
 const base=new URL(origin);if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.origin!==origin)throw Error('invalid origin');
 const url=new URL('/challenge',base);url.searchParams.set('room',code);return url.href;
}
function roomFromSearch(search){const p=new URLSearchParams(search);const code=p.get('room');return p.getAll('room').length===1&&ROOM.test(code??'')?code:null;}
function acceptUrl(search){const code=roomFromSearch(search);return code?'/play?'+new URLSearchParams({room:code,utm_source:'player_share',utm_medium:'referral',utm_campaign:'playtest'}):'/play#private-table';}
function destination(channel,url){
 if(channel==='facebook')return 'https://www.facebook.com/sharer/sharer.php?'+new URLSearchParams({u:url});
 if(channel==='whatsapp')return 'https://wa.me/?'+new URLSearchParams({text:TEXT+' '+url});
 throw Error('unsupported channel');
}
module.exports={challengeUrl,roomFromSearch,acceptUrl,destination,TEXT};
