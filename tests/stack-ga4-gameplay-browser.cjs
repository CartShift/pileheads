"use strict";
// This harness uses an intercepted synthetic production origin and tag, not GA.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../vercel-static");
const ORIGIN="https://pileheads.com";
const ID="G-CITEST0001";
(async()=>{
 const browser=await chromium.launch();
 const context=await browser.newContext({serviceWorkers:"block"});
 const google=[];let bridgeLoads=0;
 await context.route("**/*",async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==="www.googletagmanager.com"){google.push(url.href);return route.fulfill({contentType:"application/javascript",body:"/* mock tag */"});}
   if(url.origin!==ORIGIN)return route.abort();
   if(url.pathname.startsWith("/api/"))return route.fulfill({status:404,contentType:"application/json",body:"{}"});
   const clean=url.pathname.replace(/^\/+|\/+$/g,""),file=path.resolve(root,clean||"index.html");
   if(!file.startsWith(root+path.sep))return route.abort();
   for(const candidate of [file,file+".html",path.join(file,"index.html")]){
     if(fs.existsSync(candidate)&&fs.statSync(candidate).isFile()){
       if(url.pathname==="/analytics/bridge"){bridgeLoads++;return route.fulfill({path:candidate,headers:{"Content-Security-Policy":"frame-ancestors 'self'","Referrer-Policy":"no-referrer"}});}
       return route.fulfill({path:candidate});
     }
   }
   return route.fulfill({status:404,body:"not found"});
 });
 const page=await context.newPage();
 const button=name=>page.getByRole("button",{name,exact:true});
 const frame=()=>page.frames().find(f=>f.url()===ORIGIN+"/analytics/bridge");
 const events=async()=>frame()?.evaluate(()=>Array.from(window.dataLayer||[],v=>Array.from(v)).filter(v=>v[0]==="event"));
 const waitEvent=async(name)=>{await page.waitForFunction(()=>!!document.querySelector('iframe[title="Optional gameplay measurement"]'));await page.frameLocator('iframe[title="Optional gameplay measurement"]').locator("body").waitFor({state:"attached"});await frame().waitForFunction(n=>Array.from(window.dataLayer||[],v=>Array.from(v)).some(v=>v[0]==="event"&&v[1]===n),name);};
 try{
   await page.goto(ORIGIN+"/play");
   await button("Allow gameplay analytics").waitFor();
   assert.equal(bridgeLoads,0);assert.equal(google.length,0);
   await button("Reject gameplay analytics").click();
   await page.reload();
   await button("Allow gameplay analytics").waitFor();
   assert.equal(bridgeLoads,0);assert.equal(google.length,0);
   await button("Allow gameplay analytics").click();
   await waitEvent("game_open");
   assert.equal(await frame().evaluate(()=>document.referrer),"");
   assert.ok((await events()).every(e=>e[2].page_location===ORIGIN+"/play"));
   await page.getByRole("button",{name:/^Play now vs bot/}).click();
   await waitEvent("game_start");
   let entries=await events();
   assert.equal(entries.filter(e=>e[1]==="game_start").length,1);
   assert.equal(entries.find(e=>e[1]==="game_start")[2].game_mode,"local");
   // The actual frame independently rejects unknown events and arbitrary fields.
   await page.evaluate(()=>{const w=document.querySelector('iframe[title="Optional gameplay measurement"]').contentWindow;
     w.postMessage({type:"pileheads-game-event",event:"private-room-secret",mode:"online"},location.origin);
     w.postMessage({type:"pileheads-game-event",event:"room_joined",mode:"private-room-secret"},location.origin);
     w.postMessage({type:"pileheads-game-event",event:"invite_copied",mode:"online",room:"private-room-secret"},location.origin);
   });
   await waitEvent("invite_copied");
   entries=await events();
   assert.ok(!JSON.stringify(entries).includes("private-room-secret"));
   assert.ok(!entries.some(e=>e[1]==="room_joined"));
   await button("Settings").click();
   await button("Stop gameplay analytics").click();
   await page.locator('iframe[title="Optional gameplay measurement"]').waitFor({state:"detached"});
   const before=google.length;
   await page.goto(ORIGIN+"/play?room=ZZZZZZZZ");
   await button("Allow gameplay analytics").waitFor();
   assert.equal(google.length,before);
   await button("Allow gameplay analytics").click();
   await waitEvent("game_open");
   assert.equal(await frame().evaluate(()=>document.referrer),"");
   assert.ok(!JSON.stringify(await events()).includes("ZZZZZZZZ"));
   assert.equal(await page.evaluate(()=>!!window.gtag),false);
   await page.goto(ORIGIN+"/analytics/bridge");
   assert.equal(await page.evaluate(()=>!!window.gtag),false,"direct frame visit cannot initialize GA");
   assert.ok(google.every(u=>new URL(u).searchParams.get("id")===ID));
   console.log("PASS GA4 gameplay browser: separate opt-in/rejection, real quick start, fixed payloads, withdrawal, invite URL isolation and direct frame exclusion");
 }finally{await context.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
