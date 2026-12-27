'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../scripts/pwa-push-worker.js'),'utf8');
const rivalId='9ac45c19-1318-4b6a-a2f4-77335a221c2d';
const origin='https://pileheads.com';
const target=origin+'/play#challenge='+rivalId;
function harness(windows=[]){
 const events={},shown=[],opened=[];
 const self={location:{origin},registration:{async showNotification(title,options){shown.push({title,options})}},
 clients:{async matchAll(){return windows},async openWindow(url){opened.push(url)}},addEventListener(name,handler){events[name]=handler}};
 vm.runInNewContext(code,{self,URL,encodeURIComponent});
 async function dispatch(name,fields){let done;events[name]({...fields,waitUntil(p){done=p}});await done}
 return {shown,opened,dispatch};
}
(async()=>{
 const h=harness();
 await h.dispatch('push',{data:{json:()=>({version:1,kind:'challenge',rivalId,url:'https://evil.test',name:'PRIVATE',roomToken:'secret'})}});
 assert.equal(h.shown.length,1);assert.equal(h.shown[0].title,"You've been challenged!");
 assert.equal(h.shown[0].options.data.rivalId,rivalId);
 assert(!JSON.stringify(h.shown).includes('evil.test'));assert(!JSON.stringify(h.shown).includes('PRIVATE'));assert(!JSON.stringify(h.shown).includes('secret'));
 for(const invalid of [null,{version:2,kind:'challenge',rivalId},{version:1,kind:'unknown',rivalId},{version:1,kind:'challenge',rivalId:'//evil.test'}]){
  await h.dispatch('push',{data:{json:()=>invalid}});
 }
 await h.dispatch('push',{data:{json(){throw Error('bad payload')}}});
 assert.equal(h.shown.length,1);
 let closed=false;
 await h.dispatch('notificationclick',{notification:{tag:'pileheads-'+rivalId,data:h.shown[0].options.data,close(){closed=true}}});
 assert(closed);assert.equal(h.opened[0],target);
 await h.dispatch('notificationclick',{notification:{tag:'pileheads-'+rivalId,data:{url:'https://evil.test'},close(){}}});
 assert.equal(h.opened[1],origin+'/play');
 let focused=0;const existing=harness([{url:target,async focus(){focused++}},{url:origin+'/play?room=ABCDEFGH',async focus(){throw Error('must not focus')}}]);
 await existing.dispatch('notificationclick',{notification:{tag:'pileheads-'+rivalId,data:{kind:'challenge',rivalId},close(){}}});
 assert.equal(focused,1);assert.equal(existing.opened.length,0);
 console.log('Web Push receiver contract passed');
})().catch(e=>{console.error(e);process.exitCode=1});
