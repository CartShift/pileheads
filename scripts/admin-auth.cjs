'use strict';
const crypto=require('node:crypto');
const {digest}=require('./account-store.cjs');
const COOKIE='__Host-pileheads_admin',TTL=8*3600;
const hash=email=>crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
function hashes(env){
 if(env.VERCEL_ENV!=='production'||env.PILEHEAD_PLAYER_ORIGIN!=='https://pileheads.com')return [];
 const emails=[...new Set((env.PILEHEAD_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
 // Only Gmail addresses, for which Google is authoritative. Never match aliases implicitly.
 return emails.length<=20&&emails.every(x=>/^[a-z0-9.]+@gmail\.com$/.test(x))?emails.map(hash):[];
}
function cookie(header,name){
 if(typeof header!=='string'||header.length>8192)return null;
 const matches=header.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 return matches.length===1?matches[0].slice(name.length+1):null;
}
function signature(secret,body,session){return crypto.createHmac('sha256',secret).update('pileheads-admin-v1\0'+body+'\0'+digest(session)).digest('base64url')}
function ready(config){return config.enabled===true&&typeof config.flowSecret==='string'&&config.flowSecret.length>=32&&Array.isArray(config.adminEmailHashes)&&config.adminEmailHashes.length>0}
function issue(config,identity,session,now=Date.now()){
 if(!ready(config)||!digest(session)||!config.adminEmailHashes.includes(identity?.adminEmailHash))return null;
 const body=identity.adminEmailHash+'.'+(Math.floor(now/1000)+TTL);
 return body+'.'+signature(config.flowSecret,body,session);
}
function valid(config,header,session,now=Date.now()){
 if(!ready(config)||!digest(session))return false;
 const raw=cookie(header,COOKIE);
 if(!raw||!/^([0-9a-f]{64})\.([0-9]{10})\.([A-Za-z0-9_-]{43})$/.test(raw))return false;
 const [h,t,s]=raw.split('.'),expiry=Number(t),seconds=Math.floor(now/1000);
 if(!config.adminEmailHashes.includes(h)||expiry<=seconds||expiry>seconds+TTL)return false;
 return crypto.timingSafeEqual(Buffer.from(s),Buffer.from(signature(config.flowSecret,h+'.'+t,session)));
}
module.exports={COOKIE,TTL,hash,hashes,cookie,issue,valid};
