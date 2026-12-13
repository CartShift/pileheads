// Keep invite credentials out of query strings, analytics and referrer headers.
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const KEY="pileheads.pending-friend-invite.v1";
export function friendInvite(value:string):string|null{
 const trimmed=value.trim();
 if(TOKEN.test(trimmed))return trimmed;
 try{const u=new URL(trimmed);if(u.origin!==window.location.origin||u.pathname!=="/profile"||u.search)return null;
 const token=u.hash.slice(1).match(/^friend=([A-Za-z0-9_-]{43})$/)?.[1];return token??null;
 }catch{return null}
}
export function inviteLink(token:string){return window.location.origin+"/profile#friend="+token}
export function readPendingInvite(){
 const hash=window.location.hash.match(/^#friend=([A-Za-z0-9_-]{43})$/);
 if(hash){
  try{sessionStorage.setItem(KEY,JSON.stringify({token:hash[1],until:Date.now()+86400000}))}catch{}
  window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
  return hash[1];
 }
 try{const value=JSON.parse(sessionStorage.getItem(KEY)||"null");if(value&&typeof value.token==="string"&&TOKEN.test(value.token)&&value.until>Date.now())return value.token;sessionStorage.removeItem(KEY)}catch{}
 return null;
}
export function clearPendingInvite(){try{sessionStorage.removeItem(KEY)}catch{}}
