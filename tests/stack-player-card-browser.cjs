"use strict";
// Player card contract in a real browser. The account API is mocked at the
// network edge; tests/player-cards-postgres.cjs covers the real SQL.
const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs"),{fork}=require("node:child_process");
const {chromium}=require("playwright");
const E=require("../packages/game-engine"),{validAction}=require("../scripts/player-card.cjs"),Core=require("../apps/web/lib/player-card-core.cjs");
const root=path.resolve(__dirname,".."),port=44297,base=process.env.PLAYER_CARD_BASE||"http://127.0.0.1:"+port,shots=path.join(root,"artifacts/next");
const KEY=Core.KEY,later=ms=>new Date(Date.now()+ms).toISOString();
/** A three-player bot match one bot move before the end; the human is already first out. */
function almostWon(){
 for(let seed=1;seed<4000;seed++){
  const g=E.create({players:3,endgameRule:"classic",ruleSet:"under-five",seed});
  for(let seat=0;seat<3;seat++)E.autoSetup(g,seat);
  E.start(g);let before=null;
  for(let i=0;g.phase==="play"&&i<1500;i++){
   before=structuredClone(g);
   if(g.pendingDump)E.resolveDump(g,g.pendingDump.seat,E.botDumpTarget(g,g.pendingDump.seat));else E.move(g,g.turn,E.choose(g,g.turn,"random"));
  }
  if(g.phase==="over"&&g.finishedOrder[0]===0&&before&&!before.pendingDump&&before.turn!==0&&before.finishedOrder?.[0]===0&&g.people[0].pickups>0)return before;
 }
 throw Error("no fixture round");
}
async function main(){
 fs.mkdirSync(shots,{recursive:true});
 const server=process.env.PLAYER_CARD_BASE?null:fork(path.join(root,"scripts/render-server.cjs"),[],{cwd:root,execArgv:["--require",path.join(root,"tests/fixtures/mock-neon-room.cjs")],env:{...process.env,PORT:String(port),PILEHEAD_DATABASE_URL:"postgresql://fake:fake@neon.invalid/player-card",PILEHEAD_PLAYER_DATABASE_URL:""},stdio:["ignore","ignore","inherit","ipc"]});
 let browser;
 try{
  for(let i=0;server&&i<100;i++){try{if((await fetch(base+"/livez")).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true});
  const fixture=almostWon();
  for(const width of [320,390,1280]){
   const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,isMobile:width<600,hasTouch:width<600});
   const page=await context.newPage(),actions=[],errors=[];page.on("pageerror",e=>errors.push(e.message));
   let available=true,account=null,saved=null;
   await context.route("**/api/account",async route=>{
    const req=route.request();
    if(req.method()==="POST"){
     const b=req.postDataJSON();
     if(b.action==="progression")return route.fulfill({json:{available:false,progression:null}});
     if(b.action==="history")return route.fulfill({json:{available:false,rounds:[]}});
     actions.push(b.action);
     if(b.action==="login")return route.fulfill({json:{url:"https://accounts.google.com/o/oauth2/v2/auth?state=synthetic"}});
     if(b.action==="logout"){account=null;return route.fulfill({json:{enabled:true,playerCardAvailable:available,profile:null}})}
     assert.ok(account&&available&&validAction(b),"valid card request: "+JSON.stringify(b));
     if(b.action==="card_save")saved=Core.payload(Core.merge({...b.card,styled:true},saved||{}));
     if(b.action==="card_sync"&&saved)saved=Core.payload(Core.merge({...b.card,styled:true},saved));
     return route.fulfill({json:{ok:true,saved:!!saved,card:saved}});
    }
    return route.fulfill({json:{enabled:true,privacyUrl:base+"/privacy",...(available?{playerCardAvailable:true}:{}),profile:account}});
   });
   await context.route("https://accounts.google.com/**",route=>route.fulfill({contentType:"text/html",body:"Simulated identity provider"}));
   const fits=async label=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),label+" fits "+width);
   const shot=name=>page.screenshot({path:path.join(shots,`player-card-${name}-${width}.png`),fullPage:true,animations:"disabled"});
   // A new visitor sees an empty card, and opening the page stores nothing.
   await page.goto(base+"/profile");
   await page.getByRole("link",{name:/Play your first round/}).waitFor();
   await page.getByRole("article",{name:/level 1$/}).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),null);
   await fits("empty profile");await shot("new");
   // The first finished bot round fills the card with no setup.
   const finish=async seed=>{
    await page.evaluate(game=>localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game})),{...fixture,seed});
    await page.goto(base+"/privacy");await page.goto(base+"/play#resume-local");
    await page.getByRole("region",{name:"Round results"}).waitFor({timeout:20000});
    return page.getByRole("region",{name:"Your player card"});
   };
   let after=await finish(fixture.seed);
   await after.getByText("+30 points",{exact:true}).waitFor();
   await after.getByText("Level 2!",{exact:true}).waitFor();
   await after.getByText("You won “First Out”. Keep it?",{exact:true}).waitFor();
   assert.deepEqual(actions,[],"a guest round sends no card");
   await fits("round result");await page.waitForTimeout(700);await shot("round");
   await page.reload();await after.waitFor();
   assert.equal((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)).rounds,1,"reload does not count twice");
   // Later is respected for the visit, and the rematch is never blocked.
   await after.getByRole("button",{name:"Later"}).click();
   assert.equal(await after.getByRole("button",{name:"Save with Google"}).count(),0);
   await page.reload();await after.waitFor();await page.waitForTimeout(300);
   assert.equal(await after.getByRole("button",{name:"Save with Google"}).count(),0);
   await page.evaluate(()=>sessionStorage.removeItem("pileheads.card-later.v1"));await page.reload();
   // Choosing to save goes to Google, then the profile stores the card once.
   await after.getByRole("button",{name:"Save with Google"}).click();await page.waitForURL("https://accounts.google.com/**");
   account={kind:"account",name:"Card Shark",deck:"refined",expiresAt:later(3600000)};
   await page.goto(base+"/profile");
   await page.getByText("✓ Card saved to your account").waitFor();
   assert.deepEqual(actions,["login","card_save"]);assert.equal(saved.rounds,1);
   await fits("saved profile");await shot("saved");
   const collection=page.getByRole("region",{name:"Card collection"});
   await collection.getByRole("button",{name:/The Ten/}).click();await collection.getByText("Card updated.").waitFor();
   await page.getByRole("article",{name:/First Out, level 2$/}).waitFor();
   for(let i=0;i<30&&saved.portrait!=="ten";i++)await page.waitForTimeout(50);
   assert.equal(saved.portrait,"ten");
   assert.ok(await collection.getByRole("button",{name:/The Explorer/}).isDisabled());
   // Later rounds refresh the saved copy, and signing out leaves a fresh card.
   after=await finish(fixture.seed+100000);await after.getByText("✓ Saved to your account").waitFor();await shot("round-saved");assert.equal(saved.rounds,2);
   await page.goto(base+"/profile");await page.getByText("✓ Card saved to your account").waitFor();
   await page.getByRole("button",{name:"Sign out"}).click();await page.getByRole("article",{name:/level 1$/}).waitFor();
   assert.equal(saved.rounds,2,"sign-out keeps the account copy");
   // Someone who only signs in is asked first; nothing is uploaded silently.
   saved=null;account={kind:"account",name:"Card Shark",deck:"refined",expiresAt:later(3600000)};actions.length=0;
   after=await finish(fixture.seed+200000);await after.getByRole("button",{name:"Save to my account"}).waitFor();
   assert.deepEqual(actions,["card_status"]);
   // Without the server switch there is no promise to save.
   available=false;account=null;await page.reload();await after.waitFor();await page.waitForTimeout(400);
   assert.equal(await after.getByRole("button",{name:/Save/}).count(),0);
   // Turning the card off stops collecting.
   await page.goto(base+"/profile");await page.getByText("Card settings").click();
   await page.getByRole("button",{name:"Clear or turn off my card"}).click();await page.getByRole("button",{name:"Clear and turn off"}).click();
   await page.getByText("Your card is turned off on this device.",{exact:false}).waitFor();
   await finish(fixture.seed+300000).then(async region=>{await page.waitForTimeout(300);assert.equal(await region.count(),0)});
   assert.equal((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)).rounds,0);
   assert.deepEqual(errors,[]);
   console.log("PASS player card browser: "+width+"px, fills, asks once, saves by choice, syncs, clears");
   await context.close();
  }
 }finally{await browser?.close();server?.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
