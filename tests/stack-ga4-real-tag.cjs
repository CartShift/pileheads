"use strict";
// Real Google tag serialization, isolated browser and synthetic pages. Every
// analytics collection request is intercepted and NEVER forwarded to Google.
// Only Google tag JavaScript is fetched externally. No accounts or rooms exist.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../vercel-static");
const Core=require("../apps/web/lib/ga4-core.cjs");
const {events,routeForEvent}=require("../apps/web/lib/ga4-gameplay.cjs");
const origin="https://pileheads.com",id=Core.analyticsConfig().id,synthetic="ZZZZZZZZ";
(async()=>{
 const browser=await chromium.launch();
 const context=await browser.newContext({serviceWorkers:"block"});
 const hits=[],violations=[];let tags=0;
 const hasSentinel=value=>{let s=String(value||"");for(let i=0;i<3;i++){if(s.includes(synthetic))return true;try{s=decodeURIComponent(s);}catch{break;}}return false;};
 await context.route("**/*",async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin){
   const raw=[u.href,req.postData()||"",req.headers().referer||""];
   if(raw.some(hasSentinel)){violations.push("synthetic private URL found in external request");return route.abort();}
   if(u.hostname==="www.googletagmanager.com"&&req.method()==="GET"&&["/gtag/js","/gtag/destination"].includes(u.pathname)){
    tags++;return route.continue();
   }
   if(/(?:^|\/)collect$/.test(u.pathname)){
    const lines=(req.postData()||"").split("\n");
    for(const line of lines){
     const q=new URLSearchParams(u.search);for(const [k,v] of new URLSearchParams(line))q.set(k,v);
     if(q.has("en"))hits.push({event:q.get("en"),id:q.get("tid"),location:q.get("dl"),mode:q.get("ep.game_mode"),method:q.get("ep.method")});
    }
    return route.fulfill({status:204,headers:{"access-control-allow-origin":"*"}});
   }
   return route.abort();
  }
  if(u.pathname==="/api/account")return route.fulfill({contentType:"application/json",body:JSON.stringify({enabled:true,profile:null})});
  if(u.pathname.startsWith("/api/"))return route.fulfill({status:404,contentType:"application/json",body:"{}"});
  const clean=u.pathname.replace(/^\/+|\/+$/g,""),file=path.resolve(root,clean||"index.html");
  if(!file.startsWith(root+path.sep))return route.abort();
  for(const candidate of [file,file+".html",path.join(file,"index.html")]){
   if(!fs.existsSync(candidate)||!fs.statSync(candidate).isFile())continue;
   if(candidate.endsWith(".js")&&u.pathname.startsWith("/_next/static/"))return route.fulfill({contentType:"application/javascript",body:fs.readFileSync(candidate,"utf8").replaceAll("G-CITEST0001",id)});
   if(u.pathname==="/analytics/bridge")return route.fulfill({path:candidate,headers:{"Content-Security-Policy":"frame-ancestors 'self'","Referrer-Policy":"no-referrer"}});
   return route.fulfill({path:candidate});
  }
  return route.fulfill({status:404,body:"not found"});
 });
 const page=await context.newPage();
 const button=name=>page.getByRole("button",{name,exact:true});
 const wait=async(names)=>{const end=Date.now()+25000;while(Date.now()<end){if(names.every(n=>hits.some(h=>h.event===n&&h.id===id)))return;await new Promise(r=>setTimeout(r,200));}throw Error("Missing intercepted GA4 events: "+names.filter(n=>!hits.some(h=>h.event===n&&h.id===id)).join(", "));};
 const post=async(names)=>{await page.evaluate(list=>{const el=document.querySelector('iframe[title="Optional gameplay measurement"]');for(const event of list)el.contentWindow.postMessage({type:"pileheads-game-event",event,mode:"local"},location.origin);},names);};
 try{
  await page.goto(origin+"/?utm_source=instagram&room="+synthetic);
  await button("Allow analytics").waitFor();
  assert.equal(tags,0);assert.equal(hits.length,0);
  await button("Reject analytics").click();
  assert.equal(tags,0);
  await button("Analytics preferences").click();await button("Allow analytics").click();
  await wait(["page_view"]);
  const cta=page.getByRole("link",{name:"Play free online",exact:true});
  await cta.evaluate(a=>a.addEventListener("click",e=>e.preventDefault(),{once:true}));await cta.click();await wait(["play_cta_click"]);
  await page.goto(origin+"/play?room="+synthetic);
  await button("Allow gameplay analytics").waitFor();
  const prior=tags;await button("Reject gameplay analytics").click();assert.equal(tags,prior);
  await button("Allow gameplay analytics").click();await wait(["game_open"]);
  const game=events.filter(e=>routeForEvent(e)==="/play"&&e!=="game_open");
  await post(game);await wait(game);
  await page.goto(origin+"/profile");
  await page.frameLocator('iframe[title="Optional gameplay measurement"]').locator("body").waitFor({state:"attached"});
  const frame=page.frames().find(f=>f.url()===origin+"/analytics/bridge");
  await frame.waitForFunction(()=>!!window.gtag);
  await post(["sign_up","login"]);await wait(["sign_up","login"]);
  assert.deepEqual(violations,[]);
  for(const e of events){const h=hits.find(x=>x.event===e&&x.id===id);assert.equal(h.location,origin+routeForEvent(e),e+" canonical location");if(e==="login"||e==="sign_up")assert.equal(h.method,"google");else if(e!=="game_open")assert.equal(h.mode,"local");}
  assert.equal(hits.find(h=>h.event==="page_view").location,origin+"/?utm_source=instagram");
  await button("Stop gameplay analytics").click();await page.locator('iframe[title="Optional gameplay measurement"]').waitFor({state:"detached"});
  console.log("PASS real GA4 tag serialization: "+(events.length+2)+" explicit events, canonical locations, fixed parameters; collection intercepted, no synthetic private URL");
 }finally{await context.close();await browser.close();}
})().catch(err=>{console.error(err.message);process.exitCode=1;});
