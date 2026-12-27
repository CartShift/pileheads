"use strict";
// Lab measurements, not real-user Core Web Vitals. No analytics, production
// traffic, secrets, or paid performance provider. Always archive raw results.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {spawn}=require("node:child_process");
const {chromium}=require("playwright");
const ROOT=path.resolve(__dirname,"..");
let BASE="http://127.0.0.1:44294";
const out=path.join(ROOT,"artifacts/next/launch-performance.json");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<100;i++){try{if((await fetch(BASE+"/livez")).ok)return}catch{}await sleep(200)}throw Error("integrated server unavailable")}
// Measure real trusted pointer interactions inside the browser, excluding
// Playwright RPC time. Mutation -> two animation frames is a paint proxy,
// not the Event Timing API, INP, production latency or hardware FPS.
async function measureSelection(page,profile){
 await page.getByRole("button",{name:"Play now vs bot",exact:true}).click();
 await page.getByRole("heading",{name:"Your move."}).waitFor();
 const card=page.locator(".player-hand .card-hit").first();
 await card.waitFor();
 await page.evaluate(()=>{
  const values=[];window.__selectionTiming=values;
  document.addEventListener("click",event=>{
   const button=event.target.closest?.(".player-hand .card-hit");
   if(!event.isTrusted||!button)return;
   const before=button.getAttribute("aria-pressed"),start=performance.now();
   const observer=new MutationObserver(()=>{
    if(button.getAttribute("aria-pressed")===before)return;
    observer.disconnect();const committed=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     values.push({commitMs:committed-start,paintProxyMs:performance.now()-start});
    }));
   });
   observer.observe(button,{attributes:true,attributeFilter:["aria-pressed"]});
   setTimeout(()=>observer.disconnect(),2000);
  },{capture:true});
 });
 for(let i=0;i<20;i++){
  if(profile.mobile)await card.tap();
  else await card.click();
  await page.waitForFunction(n=>window.__selectionTiming.length>=n,i+1,{timeout:5000});
 }
 const samples=await page.evaluate(()=>window.__selectionTiming);
 assert.equal(samples.length,20,"one timing sample per trusted selection gesture");
 const stats=key=>{
  const sorted=samples.map(s=>s[key]).sort((a,b)=>a-b);
  const p=q=>Math.round(sorted[Math.ceil(sorted.length*q)-1]*10)/10;
  return {p50:p(.5),p95:p(.95),max:p(1)};
 };
 return {count:samples.length,commit:stats("commitMs"),paintProxy:stats("paintProxyMs"),samples,
  note:"Trusted click/tap to aria-pressed commit and two RAFs; synthetic lab proxy, not INP."};
}
async function measure(browser,route,profile){
 const context=await browser.newContext({viewport:profile.mobile?{width:390,height:844}:{width:1440,height:900},isMobile:profile.mobile,hasTouch:profile.mobile,deviceScaleFactor:1,reducedMotion:"reduce"});
 try{
  const page=await context.newPage(),external=new Set(),errors=[];
  page.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==BASE)external.add(new URL(r.url()).origin)});
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
   const metrics={lcp:null,cls:0,lcpObserved:false,clsObserved:false,shifts:[],lcpElement:null,lcpCandidate:null};
   window.__launchMetrics=metrics;
   try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){metrics.lcp=Math.round(entry.startTime);metrics.lcpObserved=true;metrics.lcpCandidate={url:entry.url||null,renderTime:entry.renderTime||null,loadTime:entry.loadTime||null,size:entry.size};metrics.lcpElement=entry.element?{tag:entry.element.tagName,id:entry.element.id||null,classes:typeof entry.element.className==="string"?entry.element.className.slice(0,160):null}:null}}).observe({type:"largest-contentful-paint",buffered:true})}catch{}
   try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){if(!entry.hadRecentInput){metrics.cls+=entry.value;metrics.shifts.push({value:entry.value,ms:Math.round(entry.startTime),sources:(entry.sources||[]).map(s=>s.node?.className?.toString()?.slice(0,120)||s.node?.nodeName||"unknown")})};metrics.clsObserved=true}}).observe({type:"layout-shift",buffered:true})}catch{}
  });
  if(profile.mobile){
   const cdp=await context.newCDPSession(page);
   await cdp.send("Network.enable");
   await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:100,downloadThroughput:200000,uploadThroughput:93750,connectionType:"cellular4g"});
   await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  }
  const response=await page.goto(BASE+route,{waitUntil:"load",timeout:60000});
  assert.equal(response.status(),200);
  const navigationEncoding=response.headers()["content-encoding"]||"identity";
  assert.equal(navigationEncoding,profile.compressed?"br":"identity","separate wire delivery profiles");
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(1000);
  const measured=await page.evaluate(()=>{
   const nav=performance.getEntriesByType("navigation")[0],resources=performance.getEntriesByType("resource");
   const sum=(list,field)=>list.reduce((total,x)=>total+(x[field]||0),0);
   const js=resources.filter(x=>x.initiatorType==="script"||/\.js(?:\?|$)/.test(x.name));
   const metrics=window.__launchMetrics;
   // Keep exact URL matching inside the browser, but archive only a same-origin
   // pathname: no query strings, account identifiers or external URLs.
   const candidate=metrics.lcpCandidate;
   let lcpResource=null;
   if(candidate?.url){
    const url=new URL(candidate.url,location.href);
    if(url.origin===location.origin){
     const resource=resources.find(r=>r.name===url.href);
     const round=value=>Math.round(value);
     lcpResource={path:url.pathname,matched:!!resource,initiator:resource?.initiatorType??null,
      startMs:resource?round(resource.startTime):null,responseStartMs:resource?round(resource.responseStart):null,
      responseEndMs:resource?round(resource.responseEnd):null,encodedBytes:resource?.encodedBodySize??null,
      transferBytes:resource?.transferSize??null,postResponseToLcpMs:resource&&metrics.lcp!==null?round(metrics.lcp-resource.responseEnd):null};
    }
   }
   const lcpAttribution=candidate?{kind:candidate.url?"image":"text-or-unattributed",size:candidate.size,
    renderTimeMs:candidate.renderTime,loadTimeMs:candidate.loadTime,resource:lcpResource}:null;
   const cssText=[...document.styleSheets].flatMap(sheet=>{try{return [...sheet.cssRules].map(rule=>rule.cssText)}catch{return []}}).join("\n");
   const arenaStyles=cssText.includes("--arena-v2-ready")&&cssText.includes("--ge5-stage-ready");
   const displayFont=resources.filter(r=>/barlow-condensed-black-italic\.(?:ttf|woff2)(?:\?|$)/.test(r.name)).map(r=>({name:new URL(r.name).pathname,bytes:r.encodedBodySize}));
   const byKind=Object.fromEntries(["script","css","link","img","fetch"].map(kind=>[kind,{count:resources.filter(r=>r.initiatorType===kind).length,encodedBytes:sum(resources.filter(r=>r.initiatorType===kind),"encodedBodySize")}])) ;
   const fullHomeAtlas=resources.filter(r=>/\/stack-home-faces-web-(?:desktop|mobile)\.webp/.test(new URL(r.name).pathname)).map(r=>new URL(r.name).pathname);
   const headerLogo=resources.filter(r=>/\/stack-media\/(?:home-logo-160|stack-home-logo-web)\.webp$/.test(new URL(r.name).pathname)).map(r=>({path:new URL(r.name).pathname,encodedBytes:r.encodedBodySize}));
   const smallScenePreloads=[...document.querySelectorAll('link[rel="preload"][as="image"]')].filter(el=>el.hasAttribute("href")&&new URL(el.getAttribute("href"),document.baseURI).pathname==="/stack-media/pile-city/environment-mobile-420.webp").map(el=>({media:el.media,matches:matchMedia(el.media).matches}));
   const smallPortrait=resources.filter(r=>new URL(r.name).pathname==="/stack-media/pile-city/environment-mobile-420.webp").map(r=>({encodedBytes:r.encodedBodySize,transferBytes:r.transferSize,startMs:Math.round(r.startTime),responseEndMs:Math.round(r.responseEnd)}));
   return {arenaStyles,displayFont,byKind,fullHomeAtlas,smallPortrait,smallScenePreloads,headerLogo,lcpMs:metrics.lcp,lcpElement:metrics.lcpElement,lcpAttribution,largestResources:resources.map(r=>({path:new URL(r.name).pathname,bytes:r.transferSize||0,kind:r.initiatorType})).sort((a,b)=>b.bytes-a.bytes).slice(0,8),cls:Math.round(metrics.cls*10000)/10000,lcpObserved:metrics.lcpObserved,clsObserved:metrics.clsObserved,shiftSources:metrics.shifts,
    ttfbMs:Math.round(nav.responseStart),domContentLoadedMs:Math.round(nav.domContentLoadedEventEnd),loadMs:Math.round(nav.loadEventEnd),
    encodedBytes:nav.encodedBodySize+sum(resources,"encodedBodySize"),transferBytes:nav.transferSize+sum(resources,"transferSize"),javascriptEncodedBytes:sum(js,"encodedBodySize"),requests:resources.length+1,
    horizontalOverflow:document.documentElement.scrollWidth>innerWidth+2};
  });
  assert.equal(measured.horizontalOverflow,false,route+" must fit viewport");
  if(profile.mobile){
   assert.equal(measured.smallPortrait.length,1,route+" must request the small mobile scenery exactly once");
   if(route!=="/"){
    // React/Next may emit both a hoisted preload and the rendered resource
    // element. The actual network request count above is the invariant.
    assert.ok(measured.smallScenePreloads.length>=1&&measured.smallScenePreloads.every(p=>p.media==="(max-width: 420px) and (max-resolution: 1.25dppx)"&&p.matches),route+" discovers the exact CSS LCP candidate early");
   }
   assert.ok(measured.smallPortrait[0].encodedBytes>0&&measured.smallPortrait[0].encodedBytes<=85000,route+" mobile scenery exceeds its transfer budget");
  }
  if(profile.mobile){
   assert.ok(measured.headerLogo.some(r=>r.path.endsWith("/home-logo-160.webp")&&r.encodedBytes>0&&r.encodedBytes<50016),route+" must load the smaller header logo");
   assert.ok(!measured.headerLogo.some(r=>r.path.endsWith("/stack-home-logo-web.webp")),route+" must not request the oversized header logo on cold mobile navigation");
  }
  if(!profile.mobile)assert.ok(measured.smallScenePreloads.every(p=>!p.matches),route+" desktop must not preload mobile scenery");
  if(measured.lcpObserved)assert.ok(measured.lcpAttribution,"observed LCP must retain candidate attribution");
  if(measured.lcpAttribution?.resource){
   assert.ok(measured.lcpAttribution.resource.path.startsWith("/"),"archive only a local resource pathname");
   assert.ok(!/[?#]/.test(measured.lcpAttribution.resource.path),"no query or fragment in attribution");
  }
  assert.equal(measured.arenaStyles,route==="/play","cold public routes must not load active arena styles; play must");
  assert.ok(measured.displayFont.some(r=>r.name.endsWith(".woff2")),"display font uses compressed format");
  assert.ok(!measured.displayFont.some(r=>r.name.endsWith(".ttf")),"no redundant TTF download in supported browsers");
  if(route==="/")assert.deepEqual(measured.fullHomeAtlas,[],"homepage decorative faces must not download the full atlas");
  assert.deepEqual(errors,[],route+" must not have client errors");
  assert.deepEqual([...external],[],route+" must not send pre-consent requests to third parties");
  const selection=route==="/play"?await measureSelection(page,profile):undefined;
  assert.deepEqual(errors,[],route+" must not have interaction errors");
  assert.deepEqual([...external],[],route+" must not send pre-consent requests during interaction");
  return {route,profile:profile.name,navigationEncoding,...measured,selection,externalOrigins:[...external],errors};
 }finally{await context.close()}
}
(async()=>{
 fs.mkdirSync(path.dirname(out),{recursive:true});
 let browser;const rows=[];
 async function run(port,compressed,profiles){
  BASE="http://127.0.0.1:"+port;
  const server=spawn(process.execPath,["scripts/render-server.cjs"],{cwd:ROOT,env:{...process.env,PORT:String(port),PILEHEAD_STATIC_COMPRESSION:compressed?"1":"0"},stdio:"ignore"});
  try{
   await ready();
   for(const profile of profiles)for(const route of ["/","/play","/how-to-play","/deck"]){
    const row=await measure(browser,route,{...profile,compressed});rows.push(row);console.log("LAUNCH PERF "+JSON.stringify(row));
   }
  }finally{server.kill("SIGTERM")}
 }
 try{
  browser=await chromium.launch({headless:true});
  await run(44294,false,[{name:"desktop-local",mobile:false},{name:"mobile-1.6Mbps-100ms-4xCPU",mobile:true}]);
  await run(44295,true,[{name:"mobile-1.6Mbps-100ms-4xCPU-brotli",mobile:true}]);
 }finally{
  fs.writeFileSync(out,JSON.stringify({kind:"synthetic lab; separate uncompressed and compressed static delivery; not field CWV or production network",browser:"Chromium",lcpTargetMs:2500,clsTarget:.1,inp:"not measured",selectionTargetMs:100,rows},null,2)+"\n");
  if(browser)await browser.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1});
