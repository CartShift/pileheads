'use strict';
const assert=require('node:assert/strict');const F=require('../scripts/facebook-connect.cjs');
const c={id:'123456789',secret:'a'.repeat(32),key:'b'.repeat(32),version:'v27.0',origin:'https://pileheads.com',enabled:true};
assert.equal(F.config({}, {enabled:true,openRegistration:true}).enabled,false);
assert.equal(new URL(F.authorize(c,'state')).searchParams.get('scope'),'public_profile,user_friends');
const raw=F.signed(c.key,{session:'abc',until:1});assert.deepEqual(F.read(c.key,raw),{session:'abc',until:1});assert.equal(F.read(c.key,raw+'x'),null);assert.equal(F.read('wrong',raw),null);
assert.match(F.hashId(c.key,'123'),/^[a-f0-9]{64}$/);assert.notEqual(F.hashId(c.key,'123'),F.hashId('other','123'));
(async()=>{
 let calls=[];const request=async(url,options)=>{calls.push([url.pathname,options]);return {ok:true,json:async()=>url.pathname.endsWith('/oauth/access_token')?{access_token:'token'}:url.pathname.endsWith('/debug_token')?{data:{is_valid:true,app_id:c.id,user_id:'123',expires_at:Math.floor(Date.now()/1000)+3600,scopes:['user_friends']}}:{data:[{id:'456'},{id:'456'},{id:'invalid'}]}}};
 assert.deepEqual(await F.exchange(c,'code',request),{subject:'123',friends:['456']});assert.equal(calls.length,3);assert.ok(calls.every(x=>x[1].redirect==='error'));
 await assert.rejects(F.exchange(c,'code',async(url,options)=>url.pathname.endsWith('/debug_token')?{ok:true,json:async()=>({data:{is_valid:true,app_id:'wrong',user_id:'123',scopes:['user_friends']}})}:request(url,options)));
 console.log('PASS Facebook optional discovery defaults, signed session state, app binding, scope and bounded friend matching');
})().catch(e=>{console.error(e);process.exitCode=1});
