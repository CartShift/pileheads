"use strict";
// Quick Play tables in real browsers: AI company for one, people taking over AI
// seats, leaving, cancelling, a whole match and the off switch. The database is
// in memory here; tests/smart-tables-postgres.cjs covers the real SQL.
const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs"),{fork}=require("node:child_process");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),port=44311,base="http://127.0.0.1:"+port,shots=path.join(root,"artifacts/next");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,label,ms=20000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error("timed out: "+label);await wait(150)}}
async function main(){
 fs.mkdirSync(shots,{recursive:true});
 const server=fork(path.join(root,"scripts/render-server.cjs"),[],{cwd:root,execArgv:["--require",path.join(root,"tests/fixtures/mock-neon-room.cjs")],stdio:["ignore","pipe","pipe","ipc"],
  env:{...process.env,NODE_ENV:"test",PORT:String(port),PILEHEAD_DATABASE_URL:"postgresql://fake:fake@neon.invalid/stack",PILEHEAD_SMART_TABLES_SCHEMA_READY:"1",PILEHEAD_SMART_TABLES_ENABLED:"1"}});
 let log="";server.stdout.on("data",b=>log+=b);server.stderr.on("data",b=>log+=b);
 const ask=message=>new Promise(resolve=>{const on=m=>{if(m.type===message.type){server.off("message",on);resolve(m)}};server.on("message",on);server.send(message)});
 const tables=async()=>(await ask({type:"quick-state"})).rooms;
 let browser;
 try{
  await until(()=>fetch(base+"/livez").then(r=>r.ok,()=>false),"server");
  browser=await chromium.launch({headless:true});
  const errors=[];
  const visitor=async(name,width)=>{
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
   const page=await context.newPage();page.on("pageerror",e=>errors.push(name+": "+e.message));
   await page.goto(base+"/play#online-table");await page.locator(".smart-lobby").waitFor();
   return page;
  };
  const sit=async page=>{await page.getByRole("button",{name:"Take a seat"}).click();await page.locator(".opponents-row").waitFor()};
  // The entrance scene may still be sweeping across; the settled page must fit.
  const fits=(page,label)=>until(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+" fits",5000);
  const shot=(page,name)=>page.screenshot({path:path.join(shots,"quick-tables-"+name+".png"),animations:"disabled"});
  /** Play one legal thing through the interface, if it is this person's turn. */
  const act=async page=>{
   const choice=page.locator('.control-panel[data-action-phase="play"] .primary-button:enabled').first();
   if(await choice.count())return choice.click({timeout:1000}).catch(()=>{});
   const card=page.locator('.playing-card[data-availability="playable"] button').first();
   if(await card.count())return card.dblclick({timeout:1000,position:{x:14,y:30}}).catch(()=>{});
   const take=page.getByRole("button",{name:/^Take/}).first();
   if(await take.count()&&await take.isEnabled())await take.click({timeout:1000}).catch(()=>{});
  };
  for(const width of [320,390,1280]){
   const page=await visitor("lobby",width);
   await page.getByText("No one else is here yet.").waitFor();
   assert.equal(await page.getByText(/people are at the tables|person is at the tables/).count(),0,"no invented player count");
   await page.getByText("Meet the AI crew").click();assert.equal(await page.locator(".smart-crew li").count(),7);
   await fits(page,"lobby "+width);await page.context().close();
  }
  // One person: a table with two labelled AI players, ready to deal.
  const ann=await visitor("ann",390);await sit(ann);
  assert.equal(await ann.locator(".opponents-row .ai-tag").count(),2);await fits(ann,"table");await shot(ann,"solo-390");
  let [table]=await tables();assert.equal(table.state.botSeats.length,2);
  await ann.getByRole("button",{name:"Start round"}).click();
  await until(async()=>(await tables())[0].state.phase==="play","solo round starts");
  // A second person takes over an AI seat during the round.
  const ben=await visitor("ben",1280);await ben.getByText("person is at the tables right now.").waitFor();await sit(ben);
  await ben.getByText("You are in! The cards and points in this seat are now yours.").waitFor();
  assert.equal((await tables()).length,1,"the second person joins the first one's table");
  await ann.locator(".table-news").getByText(/joined and takes over from/).waitFor();
  await until(async()=>await ann.locator(".opponents-row .ai-tag").count()===1,"one AI left");
  await fits(ben,"desktop table");await shot(ben,"mixed-1280");
  // Reloading returns to the same seat.
  const seatOf=async()=>(await tables())[0].state.smart.seats.map(s=>s.t||s.ai).join();
  const before=await seatOf();await ben.reload();
  await until(async()=>{const back=ben.getByRole("button",{name:/resume|return|continue|rejoin/i}).first();if(await back.count())await back.click().catch(()=>{});return ben.locator(".opponents-row").count()},"resume");
  assert.equal(await seatOf(),before);
  // Cancelling while the seat is being found gives it back.
  const cat=await visitor("cat",390);let release;const held=new Promise(r=>release=r);
  await cat.route("**/api/pilehead",async route=>{const response=await route.fetch();if(route.request().postData()?.includes("quick-join"))await held;await route.fulfill({response}).catch(()=>{})});
  await cat.getByRole("button",{name:"Take a seat"}).click();await cat.getByRole("button",{name:"Cancel",exact:true}).click();release();
  await until(async()=>(await tables())[0].state.botSeats.length===1&&(await tables())[0].state.smart.seats.filter(s=>s.t).length===2,"cancelled seat returns to AI");
  assert.equal(await cat.locator(".opponents-row").count(),0);await cat.context().close();
  // Leaving asks first, then AI plays on.
  await ben.locator(".arena-menu summary").click();
  await ben.getByRole("button",{name:"Leave table",exact:true}).first().click();
  await ben.getByRole("dialog",{name:"Leave the table"}).getByRole("button",{name:"Leave table"}).click();
  await until(async()=>(await tables())[0].state.botSeats.length===2,"left seat returns to AI");
  await ben.locator(".smart-lobby").waitFor();await ben.context().close();
  // Three rounds, the match result and a rematch.
  for(let round=1;round<=3;round++){
   if(round>1){await ann.getByRole("button",{name:"Deal round "+round}).click();const start=ann.getByRole("button",{name:"Start round"});await start.waitFor();await start.click()}
   await until(async()=>(await tables())[0].state.phase==="play","round "+round);
   await ask({type:"quick-short",code:table.code});
   await until(async()=>{await act(ann);return await ann.locator('.control-panel[data-action-phase="over"]').count()},"round "+round+" ends",60000);
  }
  await ann.locator(".results-overlay").getByText("MATCH COMPLETE").first().waitFor();
  assert.ok(await ann.locator(".results-overlay .ai-tag").count()>=2,"AI stays labelled in the result");
  await fits(ann,"result");await shot(ann,"result-390");
  await ann.getByRole("button",{name:"Rematch"}).click();
  await until(async()=>{const [t]=await tables();return t.state.smart.match===2&&t.state.round===1},"rematch");
  // Off switch: a running table goes on, nobody new is seated, the old panel is back.
  await ask({type:"quick-off"});
  await ann.getByRole("button",{name:"Start round"}).click();
  await until(async()=>(await tables())[0].state.phase==="play","running table survives the off switch");
  const dan=await browser.newPage();await dan.goto(base+"/play#online-table");
  await dan.locator(".quick-play-panel:not(.smart-lobby)").waitFor();assert.equal(await dan.locator(".smart-lobby").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS Quick Play tables in the browser: honest lobby, solo, takeover, reload, cancel, leave, full match, rematch, off switch");
 }catch(error){console.error(log.slice(-1500));throw error}
 finally{await browser?.close();server.kill()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
