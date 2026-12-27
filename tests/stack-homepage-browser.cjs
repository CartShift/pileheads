"use strict";
// Run against an integrated build (npm run build) using the same Playwright
// installation as tests/stack-next-browser.cjs. Does not touch the room API.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const PORT = 44292;
const BASE = "http://127.0.0.1:" + PORT;
const ARTIFACTS = path.resolve(process.env.STACK_HOMEPAGE_ARTIFACTS || path.join(ROOT,"artifacts","website"));
const assets = ["faces-v2","box-v2","back-v2","logo-v2","explorer-v2","sunset","box-side-v2","box-top-v2","burn-beach","faces-web-desktop","faces-web-mobile","logo-web","box-web","explorer-web-desktop","explorer-web-mobile","back-web"].map(x=>"/stack-media/stack-home-"+x+".webp");
async function waitReady(server,getLogs){
  const deadline=Date.now()+60000;
  while(Date.now()<deadline){
    if(server.exitCode!==null||server.signalCode!==null)throw Error("Integrated server exited: "+getLogs());
    try{if((await fetch(BASE+"/livez",{signal:AbortSignal.timeout(1500)})).ok)return}catch{}
    await new Promise(r=>setTimeout(r,200));
  }
  throw Error("Integrated server did not become ready: "+getLogs());
}
async function check(browser,width,height){
  const context = await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<=600,hasTouch:width<=600,reducedMotion:"reduce"});
  const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
    // Deterministic production-like closed waitlist; no signup requests.
    await page.route("**/api/growth?status=1",route=>route.fulfill({json:{reports:false,waitlist:false,funnel:false,privacyUrl:null,noticeVersion:null}}));
    const response=await page.goto(BASE+"/",{waitUntil:"networkidle"});assert.equal(response.status(),200);
    await page.getByTestId("official-home").waitFor();
    assert.equal(await page.locator("h1").count(),1);
    assert.match(await page.locator("h1").innerText(),/GOOD CARDS\.\s*BAD DECISIONS\./);
    for(const selector of ["#main-content","#the-deck","#how-to-play","#physical","footer"]) assert.equal(await page.locator(selector).count(),1,selector);
    for(const asset of assets){const r=await page.request.get(BASE+asset);assert.equal(r.status(),200,asset);assert.equal((await r.body()).subarray(8,12).toString(),"WEBP",asset)}
    await page.evaluate(async()=>{await document.fonts.ready;for(const im of document.images){im.loading="eager";await im.decode()}});
    assert.ok(await page.evaluate(()=>[...document.fonts].some(f=>f.family.replace(/["\']/g,"")==="PILEHEADS Display" && f.status==="loaded")), "locally hosted display font really loads");
    const font=await page.request.get(BASE+"/stack-media/barlow-condensed-black-italic.woff2");assert.equal(font.status(),200);assert.match(font.headers()["content-type"],/font\/woff2/);assert.equal((await font.body()).subarray(0,4).toString(),"wOF2");
    assert.ok(await page.evaluate(()=>performance.getEntriesByType("resource").some(r=>r.name.endsWith(".woff2"))),"WOFF2 was actually requested");
    const titleBox=await page.locator("#home-heading").evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);const b=r.getBoundingClientRect();return {left:b.left,right:b.right,viewport:innerWidth}});
    assert.ok(titleBox.left>=-1&&titleBox.right<=titleBox.viewport+1,"headline cannot be clipped by page overflow: "+JSON.stringify(titleBox));
    const face=page.locator("#the-deck [role=img]").first();
    const card=await face.evaluate(el=>({background:getComputedStyle(el).backgroundImage,src:el.querySelector("img")?.currentSrc,decoded:el.querySelector("img")?.naturalWidth,rect:el.getBoundingClientRect().width}));
    assert.equal(card.background,"none","decorative cards must not load a full sprite");
    assert.match(card.src,/\/stack-media\/cards\/face-14-(140|280|400)\.webp\?v=production-v123$/,"canonical BURN face");
    assert.ok(card.decoded>0&&card.rect>0,"responsive face decoded and fits its fan");
    const stage=page.getByTestId("pile-city-stage");
    const facts=stage.getByTestId("hero-facts");
    assert.ok(await facts.isVisible(),"game format and free access are visible in the title screen");
    assert.match(await facts.innerText(),/2–5 players.*Free online.*Solo and Friends need no account/);
    for(const layer of ["environment","lighting","characters","cards","effects"]){
      assert.equal(await stage.locator('[data-scene-layer="'+layer+'"]').count(),1,layer);
    }
    for(const asset of ["plaza.svg","skyline.svg"]){
      const res=await page.request.get(BASE+"/stack-media/pile-city/"+asset);
      assert.equal(res.status(),200,asset);
      assert.match(res.headers()["content-type"],/svg/);
    }
    assert.deepEqual((await stage.locator("[data-scene-character]").evaluateAll(nodes=>nodes.map(el=>el.getAttribute("data-scene-character")))).sort(),["burn","ghost","skater","zen"],"four exclusive title-screen mascots");
    assert.ok(await stage.evaluate(el=>[...el.querySelectorAll("*")].every(n=>getComputedStyle(n).animationName==="none")),"reduced motion");
    await page.emulateMedia({reducedMotion:"no-preference"});
    const pause=stage.getByRole("checkbox",{name:"Pause scene motion"});
    const pauseBox=await pause.boundingBox();assert.ok(pauseBox&&pauseBox.width>=44&&pauseBox.height>=44&&pauseBox.width<=50,"compact accessible motion toggle");
    await pause.check();
    assert.ok(await stage.locator("[data-scene-character]").evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).animationPlayState==="paused")),"pause freezes all characters");
    await page.emulateMedia({reducedMotion:"reduce"});
    for(const asset of ["environment","environment-mobile","mascot-dj","mascot-chef","mascot-skater","mascot-hero","mascot-zen","mascot-ghost","mascot-burn"]){
      const res=await page.request.get(BASE+"/stack-media/pile-city/"+asset+".webp");
      assert.equal(res.status(),200,asset);
      assert.equal((await res.body()).subarray(8,12).toString(),"WEBP",asset);
    }
    assert.equal(await page.getByRole("heading",{name:/Meet the troublemakers/i}).count(),1,"real character gallery teaser");
    await page.locator(".game-room-menu summary").click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Friends & rivals",exact:true}).waitFor();
    const navColors=await page.getByRole("navigation",{name:"Main navigation"}).locator("a").evaluateAll(links=>links.map(a=>getComputedStyle(a).color));
    assert.ok(navColors.length===7&&navColors.every(c=>["rgb(41, 35, 26)","rgb(40, 36, 27)"].includes(c)),"dark readable links on game menu: "+JSON.stringify(navColors));
    await page.locator(".game-room-menu summary").click();
    assert.ok(await stage.evaluate(el=>{const light=el.querySelector('[data-scene-layer="lighting"]'),crew=el.querySelector('[data-scene-layer="characters"]');return Number(getComputedStyle(light).zIndex)<Number(getComputedStyle(crew).zIndex)}),"cream glow must be below mascot layer");
    const lowerButtons=await page.locator('section:not([id="main-content"]) a[class*="comicButton"]').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundImage));
    assert.ok(lowerButtons.length>=4&&lowerButtons.every(bg=>bg.includes("/pile-city/button-")),"illustrated CTA family continues below the hero");
    assert.equal(await page.getByTestId("illustrated-benefits").locator("article").count(),3,"three original illustrated comic panels");
    const moveHeading=page.locator("#moves-heading");
    const movePaint=await moveHeading.evaluate(el=>({ink:getComputedStyle(el).color,paper:getComputedStyle(el.parentElement).backgroundColor,backdrop:getComputedStyle(el.parentElement).backgroundImage}));
    assert.equal(movePaint.ink,"rgb(40, 35, 27)","move chapter has readable ink");
    assert.equal(movePaint.paper,"rgba(0, 0, 0, 0)","editorial heading must not inherit masthead background");
    assert.equal(movePaint.backdrop,"none","no dark masthead texture on editorial heading");
    const portrait=await stage.locator('[data-scene-layer="environment"] img').evaluate(img=>({url:img.currentSrc,w:img.naturalWidth,h:img.naturalHeight}));
    assert.ok(width<=600?portrait.h>portrait.w:portrait.w>portrait.h,"dedicated portrait/landscape scenery");
    assert.ok(width<=420?portrait.url.includes("environment-mobile-420.webp"):width<=600?portrait.url.includes("environment-mobile-600.webp"):width<=1120?portrait.url.includes("environment-1120.webp"):portrait.url.includes("environment.webp"),"right-size scene selected at 1x DPR");
    for(const button of ["button-red.svg","button-cream.svg"]){assert.equal((await page.request.get(BASE+"/stack-media/pile-city/"+button)).status(),200);}
    assert.ok(await stage.getByRole("link",{name:"Play now",exact:true}).evaluate(el=>getComputedStyle(el).backgroundImage.includes("button-red.svg")),"illustrated CTA frame");
    assert.ok(await stage.locator('[data-scene-character]').evaluateAll(nodes=>nodes.every(img=>img.complete&&img.naturalWidth>0)),"all canonical mascots loaded");
    const gamePreview=page.locator('img[alt^="Actual PILEHEADS gameplay"]');
    assert.ok((await gamePreview.evaluate(el=>el.currentSrc)).endsWith("pileheads-gameplay-mobile.webp"),"real gameplay capture");
    assert.equal(await page.locator('#how-to-play [class*="previewLabel"],#how-to-play [class*="beachMascot"]').count(),0);
    // Guard the actual lower-page composition, not just document overflow.
    await page.getByRole("region",{name:"Physical deck updates"}).waitFor();
    await page.getByRole("heading",{name:"Deck updates are not open yet."}).waitFor();
    const lower=await page.evaluate(()=>{
      const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,w:r.width,y:r.y,h:r.height,right:r.right,bottom:r.bottom};};
      const physical=document.querySelector("#physical"),copy=document.querySelector('[data-testid="physical-copy"]'),art=document.querySelector('[data-testid="physical-artwork"]'),extra=document.querySelector('[data-testid="physical-extras"]'),proof=document.querySelector('[data-testid="home-finale"]');
      const rgb=s=>s.match(/\d+/g).slice(0,3).map(Number);
      const lum=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
      const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
      const bg=getComputedStyle(proof).backgroundColor;
      return {physical:box(physical),copy:box(copy),art:box(art),extra:box(extra),proof:box(proof),contrast:contrast(getComputedStyle(proof.querySelector("p:not([class])")).color,bg),headingContrast:contrast(getComputedStyle(proof.querySelector("h2")).color,bg),proofActions:[...proof.querySelectorAll("a")].map(box),bodyFont:parseFloat(getComputedStyle(extra.querySelector("p")).fontSize),bodyWeight:getComputedStyle(extra.querySelector("p")).fontWeight,contained:[...extra.querySelectorAll("section,form,p,button,input")].every(el=>{const r=box(el),e=box(extra);return r.w===0||r.x>=e.x-1&&r.right<=e.right+1;})};
    });
    assert.ok(Math.abs(lower.proof.x-lower.physical.x)<=1&&Math.abs(lower.proof.w-lower.physical.w)<=1,"closing invitation aligns with homepage chapters: "+JSON.stringify(lower));
    assert.ok(await page.evaluate(()=>{const demo=document.querySelector("#moves-heading"),why=document.querySelector("#why-stack");return !!(demo.compareDocumentPosition(why)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!document.querySelector("#what-is-pileheads");}),"playable demo comes first and the definition stays on the page");
    assert.ok(lower.contrast>=4.5&&lower.headingContrast>=4.5,"readable closing invitation contrast");
    assert.ok(lower.proofActions.every(r=>r.h>=44&&r.x>=lower.proof.x&&r.right<=lower.proof.right+1),"closing CTA targets stay within panel");
    if(width<=600){
      assert.ok(lower.proofActions.every(r=>r.h<=64),"phone closing actions stay on one line: "+JSON.stringify(lower.proofActions));
    }
    assert.ok(lower.extra.y>=Math.max(lower.art.bottom,lower.copy.bottom)-1&&lower.extra.w>=lower.physical.w*.7,"utility row stays below product artwork and copy");
    if(width>600){
      const artwork=await page.getByTestId("physical-artwork").evaluate(el=>{
        const area=el.getBoundingClientRect();
        const cards=[...el.children].map(n=>n.getBoundingClientRect());
        return {count:cards.length,left:Math.min(...cards.map(r=>r.left)),right:Math.max(...cards.map(r=>r.right)),width:innerWidth,area:area.width};
      });
      assert.equal(artwork.count,5,"four faces and the shared back");
      assert.ok(artwork.left>=-1&&artwork.right<=artwork.width+1,"the fanned deck is not cut off by the window: "+JSON.stringify(artwork));
    }
    if(width>=851){
      assert.ok(Math.abs(lower.proofActions[1].y-lower.proofActions[2].y)<=1,"secondary actions share a baseline");
      assert.ok(Math.abs(lower.proofActions[1].h-lower.proofActions[2].h)<=1,"secondary actions have equal height");
    }
    assert.ok((width<=600?lower.copy.w>=lower.physical.w*.8:lower.copy.w>=400),"product copy has a generous readable column");
    assert.ok(lower.bodyFont>=14&&Number(lower.bodyWeight)<=600&&lower.contained,"utility copy and controls fit without oversized inherited typography");
    assert.ok(lower.physical.h< (width<=600?900:800),"physical chapter does not become an excessively tall narrow text column: "+JSON.stringify(lower));
    console.log("PASS homepage lower-section composition "+width+"px "+JSON.stringify(lower));
    const layout=await page.evaluate(()=>({
      documentWidth:document.documentElement.scrollWidth, viewport:innerWidth,
      broken:[...document.images].filter(x=>!x.complete||x.naturalWidth===0).map(x=>x.src),
      buttons:[...document.querySelectorAll("a")].filter(x=>x.getBoundingClientRect().width===0).map(x=>x.textContent)
    }));
    assert.ok(layout.documentWidth<=layout.viewport+1,JSON.stringify(layout));
    assert.deepEqual(layout.broken,[]);
    assert.deepEqual(layout.buttons,[]);
    const cta=page.getByRole("link",{name:"Play now",exact:true});
    assert.equal(await cta.getAttribute("href"),"/play#play-bot");
    const rect=await cta.boundingBox();assert.ok(rect&&rect.height>=44&&rect.x>=-1&&rect.x+rect.width<=width+1,"primary CTA must fit and be touch-friendly");
    for(const href of ["/play","/deck","/how-to-play","/privacy","/terms","/impressum"]){assert.ok(await page.locator('a[href="'+href+'"]').count(),href);assert.equal((await page.request.get(BASE+href)).status(),200,href)}
    await page.screenshot({path:path.join(ARTIFACTS,"homepage-"+width+".png"),fullPage:true,animations:"disabled"});
    if([320,390,1350,1696].includes(width)){
      await page.locator("#physical").screenshot({path:path.join(ARTIFACTS,"physical-chapter-"+width+".png"),animations:"disabled"});
      await page.getByTestId("home-finale").screenshot({path:path.join(ARTIFACTS,"playtest-chapter-"+width+".png"),animations:"disabled"});
    }
    for(const [href,title] of [["/privacy","Privacy notice"],["/terms","Terms of use"],["/impressum","Impressum"]]){
      const legalResponse=await page.goto(BASE+href);assert.equal(legalResponse.status(),200,href);assert.equal(await page.getByRole("heading",{level:1,name:title,exact:true}).count(),1);
      assert.equal((await page.request.get(BASE+href+"/")).status(),200,href+" trailing slash");
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),href+" fits viewport");
    }
    await page.goto(BASE+"/stack",{waitUntil:"networkidle"});
    const demo=page.getByTestId("move-examples");
    for(const [move,trigger,result] of [["DUMP","Play DUMP","Your opponent received all three cards"],["BURN","Play BURN","The pile and BURN are gone"],["SLAM","Complete the SLAM","Four sevens"]]){
      await demo.getByRole("button",{name:new RegExp("^"+move)}).click();
      await demo.getByRole("button",{name:trigger,exact:true}).click();
      assert.match(await demo.getByRole("status").innerText(),new RegExp(result));
      assert.equal(await demo.locator("[data-played]").getAttribute("data-played"),"true");
      assert.ok(await demo.evaluate(el=>el.scrollWidth<=el.clientWidth+2),"move demo fits");
      await demo.getByRole("button",{name:"Reset example"}).click();
      assert.equal(await demo.locator("[data-played]").getAttribute("data-played"),"false");
    }
    await page.locator(".game-room-menu summary").click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"The deck"}).click();
    await page.waitForURL("**/deck");
    assert.match(await page.locator("h1").innerText(),/The PILEHEADS\s*deck/i);
    assert.equal(await page.locator(".public-card").count(),16,"15 official faces plus the card back");
    assert.ok(await page.locator(".public-card").evaluateAll(nodes=>nodes.every(el=>el.getAttribute("src").includes("v=production-v123")||el.getAttribute("src")==="/experimental/pileheads-under-five.webp")),"all public cards use official current assets");
    assert.match(await page.locator("main").innerText(),/58 PLAYING CARDS · 15 UNIQUE FACES/);
    assert.match(await page.locator("main").innerText(),/physical edition contains 60 cards: 58 playing cards and two double-sided English\/German rule cards/i);
    assert.equal(await page.locator('.public-card[alt="UNDER card"]').count(),0,"retired UNDER artwork must not appear");
    const downFive=page.locator('.public-card[src="/experimental/pileheads-under-five.webp"]');
    assert.equal(await downFive.count(),1,"official 5 DOWN artwork appears exactly once");
    await downFive.scrollIntoViewIfNeeded();
    await downFive.evaluate(img=>img.decode());
    assert.ok(["/stack-media/home-under-five-180.webp","/stack-media/home-under-five-360.webp"].includes(await downFive.evaluate(img=>new URL(img.currentSrc).pathname)),"1x gallery uses a responsive derivative; cached 360px variants may be reused");
    await page.goto(BASE+"/stack");
    await page.getByRole("link",{name:"Play now",exact:true}).click();
    await page.waitForURL(/\/play(?:[#?].*)?$/);
    assert.deepEqual(errors,[],"client errors");
    console.log("PASS official homepage "+width+"px: layout, media, links, game navigation");
  }finally{await context.close()}
}
(async()=>{
  fs.mkdirSync(ARTIFACTS,{recursive:true});
  const server=spawn(process.execPath,["scripts/render-server.cjs"],{cwd:ROOT,env:{...process.env,PORT:String(PORT)},stdio:["ignore","pipe","pipe"]});
  let serverLog="";
  for(const stream of [server.stdout,server.stderr])stream.on("data",chunk=>{serverLog=(serverLog+chunk).slice(-6000)});
  let browser;
  try{await waitReady(server,()=>serverLog);browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});for(const [w,h] of [[320,740],[390,844],[768,1024],[1350,1080],[1696,810],[1440,900]])await check(browser,w,h)}
  finally{if(browser)await browser.close();server.kill("SIGTERM")}
})().catch(e=>{console.error(e);process.exitCode=1});
