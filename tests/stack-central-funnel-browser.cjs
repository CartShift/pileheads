"use strict";
// Browser integration using the actual exported app and mocked growth API.
// No traffic goes to production, no email addresses or events are persisted.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const Engine=require("../packages/game-engine");
const ROOT=path.resolve(__dirname,"../vercel-static"),ORIGIN="https://pileheads.com";
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
 try{
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const ctx=await browser.newContext({viewport,reducedMotion:"reduce",serviceWorkers:"block"}),events=[],errors=[];
  let enabled=true;
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==ORIGIN)return route.abort();
   if(u.pathname==="/api/growth"){
    if(route.request().method()==="POST"){events.push(route.request().postDataJSON());return route.fulfill({status:202,json:{ok:true}});}
    if(u.searchParams.has("analytics_policy"))return route.fulfill({json:{banner:"quiet",ga4:"opt-in",aggregate:true}});
    return route.fulfill({json:{ok:true,waitlist:enabled,postRoundCapture:enabled,funnel:false,privacyUrl:ORIGIN+"/privacy",noticeVersion:"test"}});
   }
   if(u.pathname.startsWith("/api/"))return route.fulfill({status:404,json:{}});
   const f=path.resolve(ROOT,u.pathname.replace(/^\/+|\/+$/g,"")||"index.html");
   if(!f.startsWith(ROOT+path.sep))return route.abort();
   for(const candidate of [f,f+".html",path.join(f,"index.html")])if(fs.existsSync(candidate)&&fs.statSync(candidate).isFile())return route.fulfill({path:candidate});
   return route.fulfill({status:404,body:"not found"});
  });
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
  await ctx.addInitScript(()=>{if(!sessionStorage.getItem("test-seeded")){sessionStorage.setItem("pileheads-arrival-channel-v1","direct");sessionStorage.setItem("test-seeded","1");}});
  await page.goto(ORIGIN+"/play?utm_source=reddit");
  await page.getByRole("button",{name:"Play now vs bot",exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.phase==="play");
  await page.waitForFunction(()=>sessionStorage.getItem("pileheads-round-progress-v2")?.includes('"started":true'));
  for(let i=0;i<30&&!events.some(e=>e.metric==="game_started");i++)await page.waitForTimeout(100);
  assert.deepEqual(events.filter(e=>e.metric==="game_started"),[{action:"aggregate_event",metric:"game_started",channel:"reddit"}]);
  await page.reload();
  await page.locator('.game-table-shell[data-phase="play"]').waitFor();
  assert.equal(events.filter(e=>e.metric==="game_started").length,1,"refresh does not double count");
  // Use the canonical engine to bring the exact saved round to completion,
  // then restore it. This isolates the refresh/results/capture contract.
  const g=await page.evaluate(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")).game);
  for(let i=0;g.phase==="play"&&i<1200;i++){
   if(g.pendingDump)Engine.resolveDump(g,g.pendingDump.seat,Engine.botDumpTarget(g,g.pendingDump.seat));
   else Engine.move(g,g.turn,Engine.choose(g,g.turn,"random"));
  }
  assert.equal(g.phase,"over");Engine.invariant(g);
  await page.evaluate(game=>localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game})),g);
  await page.reload();
  await page.getByRole("region",{name:"Round results"}).waitFor();
  await page.getByRole("button",{name:/The physical deck is coming/}).waitFor();
  for(let i=0;i<30&&!events.some(e=>e.metric==="game_completed");i++)await page.waitForTimeout(100);
  assert.deepEqual(events.filter(e=>e.metric==="game_completed"),[{action:"aggregate_event",metric:"game_completed",channel:"reddit"}]);
  await page.reload();
  await page.getByRole("button",{name:/The physical deck is coming/}).waitFor();
  assert.equal(events.filter(e=>e.metric==="game_completed").length,1);
  await page.getByRole("button",{name:"Not now",exact:true}).click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("pileheads-capture-device-v1")).lastShownAt),0);
  assert.equal(await page.getByRole("button",{name:/The physical deck is coming/}).count(),0);
  for(let i=0;i<30&&!events.some(e=>e.metric==="capture_post_round_first_dismissed");i++)await page.waitForTimeout(100);
  assert.ok(events.some(e=>e.metric==="capture_post_round_first_dismissed"&&e.channel==="reddit"));
  assert.equal(await page.evaluate(()=>typeof window.gtag),"undefined");
  assert.deepEqual(errors,[]);await ctx.close();
  console.log("PASS central funnel browser",viewport.width,": start, resume, canonical completion fixture, result refresh, capture, GA exclusion");
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
