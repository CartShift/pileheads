"use strict";
/**
 * Production Next React tabletop acceptance, with a real Node/WebSocket
 * backend and isolated deterministic mock Neon.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { fork } = require("node:child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const WEB_PORT = 44291;
const WEB = "http://127.0.0.1:" + WEB_PORT;
const API = WEB; // One Render Node runtime hosts Next static pages, API and WebSocket.
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitReady(url, logs) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try { const response = await fetch(url); if (response.ok) return; } catch {}
    await sleep(200);
  }
  throw Error("Server did not start: " + url + "\n" + logs().slice(-5000));
}
function readGame(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("stack-next-local-save-v1") || "null")?.game);
}

async function resumeFixture(page, game) {
  // Return to the lobby before replacing the fixture so a running bot
  // cannot overwrite the fixture during the reload. Active games auto-resume.
  await page.locator(".arena-menu summary").click();
  await page.getByRole("button",{name:"Leave table",exact:true}).click();
  await page.locator(".stack-lobby").waitFor();
  await page.evaluate(saved => localStorage.setItem("stack-next-local-save-v1", JSON.stringify({version:1,game:saved})), game);
  await page.reload({waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Resume game"}).click();
  await page.getByRole("heading",{name:"Your move."}).waitFor();
  assert.equal((await readGame(page)).moves, game.moves);
}
async function endgameSettingsAndBridge(browser) {
  const Engine = require("../dist/pilehead/engine.js");
  // Never rely on a random deal to expose a rare final-hand + face-up bridge.
  const g = Engine.create({players:2,seed:852239,endgameRule:"classic"});
  Engine.autoSetup(g,1);
  Engine.start(g);
  g.ashes.push(...g.stock.splice(0));
  const p = g.people[0];
  const first = p.hand[0];
  g.ashes.push(...p.hand.splice(1));
  const sameFace = c => c.kind === first.kind &&
    (c.kind === "number" ? c.rank === first.rank : c.action === first.action);
  if (!sameFace(p.up[0])) {
    const zones = [g.ashes, g.pile, p.up, p.down,
      g.people[1].hand, g.people[1].up, g.people[1].down];
    let swapped = false;
    for (const zone of zones) {
      const index = zone.findIndex(sameFace);
      if (index < 0) continue;
      [p.up[0],zone[index]]=[zone[index],p.up[0]];
      swapped = true;
      break;
    }
    assert.ok(swapped, "must find matching face-up number/action for bridge fixture");
  }
  g.turn=0;
  Engine.invariant(g);
  const context=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"
  });
  await context.addInitScript(data=>{
    localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game:data}));
  },g);
  const page=await context.newPage();
  try {
    await page.goto(WEB + "/play");
    await page.getByRole("button",{name:"Resume game"}).click();
    const faceup=page.locator(".faceup-row .visible-up .card-hit");
    assert.ok(await page.locator(".faceup-row").isVisible(),"a legal bridge keeps table cards in view on phones");
    const expectedBridgeCards = p.up.filter(sameFace).length;
    assert.equal(await page.locator('.faceup-row .visible-up .playing-card[data-availability="playable"]').count(), expectedBridgeCards,
      "bridge hints include complete hand plus matching face-up groups");
    assert.equal(await faceup.count(),expectedBridgeCards,
      "only genuinely matching face-up cards can be selected for a bridge");
    await faceup.first().click();
    assert.equal(await page.locator(".player-hand .playing-card.is-selected").count(),1,
      "selecting a face-up bridge automatically selects the entire last hand");
    assert.equal(await page.locator(".faceup-row .playing-card.is-selected").count(),1);
    // Drag from the selected hand card, not just the face-up card. The
    // displayed group must exactly match the two-card legal bridge.
    const handCard=page.locator(".player-hand .playing-card.is-selected .card-hit");
    const pile=page.locator('[data-drop-target="pile"]');
    await handCard.scrollIntoViewIfNeeded();
    const from=await handCard.boundingBox(),to=await pile.boundingBox();
    assert.ok(from&&to,"bridge drag endpoints are visible");
    await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await page.mouse.down();
    await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:10});
    const ghost=page.locator(".drag-ghost.is-group");
    await ghost.waitFor();
    assert.equal(await ghost.getAttribute("data-card-count"),"2","bridge drag previews both selected cards");
    assert.equal(await ghost.locator(".drag-group-card").count(),2);
    await page.mouse.up();
    await ghost.waitFor({state:"detached"});
    await page.waitForFunction(() => JSON.parse(
      localStorage.getItem("stack-next-local-save-v1") || "null")?.game?.moves>=1);
    assert.notEqual((await readGame(page)).people[0].hand.length,1,
      "final hand and face-up bridge must resolve as one legal engine move");
    console.log("PASS Next Classic parity: last-hand plus face-up card bridge is playable");
  } finally {await context.close()}

  const standard=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const regular=await standard.newPage();
  try {
    await regular.goto(WEB + "/play");
    const settingsTrigger=regular.getByRole("button",{name:"Game settings"});
    await settingsTrigger.click();
    const settings=regular.getByRole("dialog",{name:"Game settings"});
    const input=settings.getByRole("checkbox",{name:/Final Duel/i});
    // A real keyboard user must reach the rule toggle and select box,
    // not get trapped in a loop containing only modal buttons.
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,
      "modal initially focuses first usable control");
    await regular.keyboard.press("Tab");
    const motionSelect=settings.getByRole("combobox",{name:"Motion and effects"});
    assert.equal(await motionSelect.evaluate(el=>document.activeElement===el),true,
      "Tab reaches the motion setting after the Final Duel checkbox");
    const done=settings.getByRole("button",{name:"Done"});
    await done.focus();
    await regular.keyboard.press("Tab");
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,
      "Tab cycles from the last modal action to its first control");
    await regular.keyboard.press("Shift+Tab");
    assert.equal(await done.evaluate(el=>document.activeElement===el),true,
      "Shift+Tab cycles from first control to last modal action");
    await settingsTrigger.focus();
    await regular.keyboard.press("Tab");
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,
      "Tab recovers focus if it escapes the modal");
    await settingsTrigger.focus();
    await regular.keyboard.press("Shift+Tab");
    assert.equal(await done.evaluate(el=>document.activeElement===el),true,
      "Shift+Tab recovers focus to last control");
    await regular.keyboard.press("Escape");
    await settings.waitFor({state:"detached"});
    assert.equal(await settingsTrigger.evaluate(el=>document.activeElement===el),true,
      "Escape restores focus to the settings opener");
    await settingsTrigger.click();
    await input.focus();
    assert.equal(await input.isChecked(),false,"Final Duel defaults OFF in clean local storage");
    await input.check();
    await settings.getByRole("button",{name:"Done"}).click();
    await startUncoachedTable(regular,4);
    assert.equal((await readGame(regular)).endgameRule,"final-duel",
      "chosen Final Duel rule must be in actual local engine state");
    await regular.locator(".arena-menu summary").click();
    await regular.getByRole("button",{name:"Settings",exact:true}).click();
    const inMatch=regular.getByRole("dialog",{name:"Game settings"}).getByRole("checkbox",{name:/Final Duel/i});
    assert.equal(await inMatch.isChecked(),true);
    await inMatch.uncheck();
    assert.equal((await readGame(regular)).endgameRule,"classic",
      "setup settings must update current match, not only future preference");
    await regular.getByRole("button",{name:"Back to table"}).click();
    await regular.getByRole("button",{name:"Start round"}).click();
    await regular.locator(".arena-menu summary").click();
    await regular.getByRole("button",{name:"Settings",exact:true}).click();
    assert.equal(await regular.getByRole("dialog",{name:"Game settings"})
      .getByRole("checkbox",{name:/Final Duel/i}).isDisabled(),true,"live round rules must be locked");
    assert.equal(new URL(regular.url()).hash,"#resume-local");
    await regular.reload();
    await regular.locator(".game-table-shell").waitFor();
    assert.equal((await readGame(regular)).endgameRule,"classic",
      "saved games preserve the rule last selected during setup");
    console.log("PASS Next Settings: default OFF, opt-in, setup changes, round lock and persistence");
  } finally {await standard.close()}
}

async function sameOriginNavigation(browser) {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page = await context.newPage();
  try {
    await page.goto(WEB + "/stack", {waitUntil:"domcontentloaded"});
    await page.getByRole("link",{name:"Play now",exact:true}).click();
    // The primary homepage CTA now starts the guided match directly.
    await page.getByRole("heading",{name:"Your move."}).waitFor();
    assert.equal((await readGame(page)).phase,"play","primary CTA must create a playable round");
    assert.equal(new URL(page.url()).pathname,"/play","Next landing should lead to the real playable table");
    await page.getByRole("link", {name:"PILEHEADS home", exact:true}).click();
    await page.getByRole("heading",{name:/GOOD CARDS\.\s*BAD DECISIONS\./}).waitFor();
    assert.equal(new URL(page.url()).pathname,"/","logo returns to Next landing, not Classic redirect");
    assert.equal(await page.locator('a[href="/pilehead/index.html"]').count(),0);
    console.log("PASS one-server Next route transitions: /stack → /play → /");
  } finally { await context.close(); }
}
// Check actual initial viewport geometry, not Playwright's automatic scroll-to-click.
async function assertOrdinaryViewport(page, label) {
  await page.evaluate(() => window.scrollTo({top:0, left:0, behavior:"instant"}));
  await page.waitForFunction(() => {
    const hand = document.querySelector(".player-hand");
    return hand && Number(hand.dataset.handColumns) >= 3 && hand.clientWidth > 50;
  });
  // Wait for the actual layout stylesheet, fonts and ResizeObserver grid
  // measurements to settle, independent of whether the geometry passes.
  await page.waitForFunction(() => {
    const shell=document.querySelector(".game-table-shell");
    return shell && getComputedStyle(shell).getPropertyValue("--tabletop-layout-ready").trim()==="1";
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const selectors=[".game-header",".game-meta",".table-center",".hand-stage",".control-panel"];
    let previous="", stable=0;
    const start=performance.now();
    while(stable<4 && performance.now()-start<2000){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const snapshot=JSON.stringify(selectors.map(selector=>{
        const r=document.querySelector(selector)?.getBoundingClientRect();
        return r ? [r.top,r.bottom,r.width].map(n=>Math.round(n*2)/2) : null;
      }));
      stable=snapshot===previous ? stable+1 : 0;
      previous=snapshot;
    }
    if(stable<4) throw Error("Tabletop geometry did not stabilize");
    window.scrollTo({top:0,left:0,behavior:"instant"});
  });
  const geometry = await page.evaluate(() => {
    const rect = selector => {
      const el=document.querySelector(selector);
      if(!el) return null;
      const r=el.getBoundingClientRect();
      return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};
    };
    return {height:window.innerHeight,width:window.innerWidth,
      scrollY:window.scrollY, pageWidth:document.documentElement.scrollWidth,
      pile:rect(".pile-slot.played"), hand:rect(".hand-stage"),
      actions:rect(".arena-action-lip .control-panel"), turn:rect(".game-meta"),
      pileAction:rect(".pile-direct-action"), phase:document.querySelector(".game-table-shell").dataset.phase,
      header:rect(".game-header"), coach:rect(".coach-tip"), opponents:rect(".opponents-row"),
      faceup:rect(".faceup-row"), headingFont:getComputedStyle(document.querySelector(".game-meta h1")).fontSize,
      buttons:[...document.querySelectorAll(".control-panel .button-group > button")].map(el=>{
        const r=el.getBoundingClientRect(); return {label:el.textContent.trim(),top:r.top,bottom:r.bottom,height:r.height};
      })};
  });
  assert.equal(await page.locator(".game-table-shell").evaluate(el =>
    getComputedStyle(el).getPropertyValue("--tabletop-skin-ready").trim()), "1",
    "comic tabletop skin must be loaded");
  assert.equal(await page.locator(".game-table-shell").evaluate(el=>getComputedStyle(el).getPropertyValue("--city-arena-ready").trim()),"1","Pile City arena skin must be loaded");
  assert.equal(await page.locator(".tabletop").evaluate(el=>getComputedStyle(el).getPropertyValue("--city-arena-finish").trim()),"1","printed arena finish is applied");
  assert.equal(await page.locator(".tabletop").evaluate(el=>getComputedStyle(el).getPropertyValue("--city-continuous-felt").trim()),"1","continuous physical felt is applied");
  assert.equal(await page.locator(".arena-v2").evaluate(el=>getComputedStyle(el).getPropertyValue("--arena-v2-ready").trim()),"1","structural arena scene active");
  assert.equal(await page.locator(".arena-surface").count(),1,"single physical scene");
  assert.equal(await page.locator(".arena-v2").evaluate(el=>getComputedStyle(el).getPropertyValue("--ge5-stage-ready").trim()),"1","GE5 composition active");
  const stageLight=page.locator(".arena-stage-light");
  assert.equal(await stageLight.count(),1,"one decorative lighting plane");
  assert.equal(await stageLight.getAttribute("aria-hidden"),"true");
  assert.equal(await stageLight.evaluate(el=>getComputedStyle(el).pointerEvents),"none","lighting never intercepts input");
  const pilePresentation=await page.locator('[data-pile-kind="played"]').evaluate(el=>{
    const size=Number(el.dataset.pileSize);
    const layers=[...el.querySelectorAll(".pile-layer")];
    const tops=layers.filter(layer=>layer.dataset.pileTop==="true");
    const centered=tops.length===1 && new DOMMatrix(getComputedStyle(tops[0]).transform).isIdentity;
    return {size, count:layers.length, tops:tops.length, centered};
  });
  assert.equal(pilePresentation.count,Math.min(pilePresentation.size,5),"only the last five public cards rendered");
  assert.equal(pilePresentation.tops,pilePresentation.size?1:0,"exactly one top card when nonempty");
  if(pilePresentation.size)assert.ok(pilePresentation.centered,"top pile card stays centered");
  assert.ok(await page.locator(".table-center").isVisible(),"deck and piles stay visible during setup and play");
  if(geometry.phase==="setup")assert.equal(await page.locator(".arena-surface .arena-action-lip .control-panel").count(),1,"setup controls stay inside the scene");
  else assert.equal(await page.locator(".arena-action-lip").count(),0,"ordinary play has no action dock");
  assert.equal(await page.locator(".arena-engraving").count(),1,"independent illustrated table layer");
  assert.equal(await page.locator(".arena-menu summary").count(),1,"minimal HUD");
  assert.equal(await page.locator(".table-center").evaluate(el=>getComputedStyle(el,"::before").backgroundImage),"none","center ring must be ink on the table, not a second panel");
  assert.equal(await page.locator(".burn-mark svg").count(),1,"printed burn emblem remains decorative");
  assert.ok(geometry.scrollY <= 2, label+" must start at scroll zero");
  assert.ok(geometry.pageWidth <= geometry.width+2,label+" horizontal overflow");
  for(const key of ["pile","hand","turn",...(geometry.actions?["actions"]:[]),...(geometry.pileAction?["pileAction"]:[])]){
    const r=geometry[key];
    assert.ok(r && r.top>=-2 && r.bottom<=geometry.height+2,
      label+" "+key+" must fit the initial viewport: "+JSON.stringify(geometry));
  }
  if(geometry.actions){
    assert.ok(geometry.actions.top>=geometry.hand.bottom-2,label+" setup dock must not cover hand");
    assert.ok(geometry.buttons.length && geometry.buttons.every(b=>b.height>=44 && b.bottom<=geometry.height+2),
      label+" setup buttons should have a 44px target and fit: "+JSON.stringify(geometry));
  }
  if(geometry.pileAction)assert.ok(geometry.pileAction.bottom-geometry.pileAction.top>=44&&geometry.pileAction.bottom<=geometry.hand.top+2,label+" pile action must fit above the hand");
  console.log("PASS initial viewport: "+label+" "+JSON.stringify(geometry));
}

// Capture real current gameplay for the public website, without private data.
// The lobby has one start button. Table size and tips are options below it.
async function startUncoachedTable(page,players){
  await page.getByRole("radio",{name:players===2?"1 opponent":(players-1)+" opponents"}).check();
  await page.getByRole("checkbox",{name:"Show tips"}).uncheck();
  await page.getByRole("button",{name:"Choose my opening cards first"}).click();
}
async function brandCaptureScenarios(browser) {
  const dir=path.resolve(ROOT,"artifacts/next"); fs.mkdirSync(dir,{recursive:true});
  for(const [name,width,height] of [["mobile",390,844],["wide",768,900],["desktop",1280,860]]){
    const context=await browser.newContext({viewport:{width,height},isMobile:name==="mobile",hasTouch:name==="mobile",reducedMotion:"reduce"});
    try{
      const page=await context.newPage();
      await page.goto(WEB+"/play",{waitUntil:"domcontentloaded"});
      await page.getByRole("button",{name:"Choose my opening cards first"}).click();
      await page.getByRole("button",{name:"Start round"}).click();
      await page.getByRole("heading",{name:"Your move."}).waitFor();
      assert.equal(await page.getByRole("combobox",{name:"Deck style"}).count(),0);
      await page.waitForFunction(()=>document.querySelectorAll(".player-hand .playing-card.theme-refined").length===3);
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
      assert.match(await page.title(),/PILEHEADS/);
      assert.equal(await page.getByRole("link",{name:"PILEHEADS home",exact:true}).count(),1);
      assert.doesNotMatch(await page.locator("body").innerText(),/\bSTACK\b/);
      await page.screenshot({path:path.join(dir,"pileheads-marketing-"+name+".png"),fullPage:true,animations:"disabled"});
    }finally{await context.close()}
  }
}

async function localScenarios(browser) {
  for (const device of [
    { width: 1280, height: 860, mobile: false },
    { width: 390, height: 844, mobile: true },
    { width: 360, height: 740, mobile: true }
  ]) {
    const context = await browser.newContext({
      viewport: { width: device.width, height: device.height },
      isMobile: device.mobile, hasTouch: device.mobile, reducedMotion: "reduce"
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(WEB + "/play", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Choose my opening cards first" }).click();
      await assertOrdinaryViewport(page, "practice setup "+device.width+"x"+device.height);
      await page.getByRole("button", { name: "Start round" }).click();
      await page.getByRole("heading", { name: "Your move." }).waitFor({ timeout: 10000 });
      await assertOrdinaryViewport(page, "practice play "+device.width+"x"+device.height);
      assert.match(await page.locator(".tabletop-announcement").textContent(),/Your turn.*Any number or special card can follow/,"persistent live region announces the current turn and rule");
      const hand = page.locator(".player-hand .card-hit");
      assert.equal(await hand.count(), 3, "opening hand holds three cards");
      if(device.mobile){
        const faceups=page.locator(".faceup-row .visible-up:visible");
        const backs=page.locator(".faceup-row .blind-under:visible");
        assert.equal(await faceups.count(),3,"face-up cards stay visible while playing from the hand");
        assert.equal(await backs.count(),3,"face-down backs stay visible while playing from the hand");
      }
      const menu=page.locator(".arena-menu summary");
      const menuCard=hand.first();
      await menuCard.click();
      await menu.click();
      await page.keyboard.press("p");
      assert.equal((await readGame(page)).moves,0,"open game menu suppresses gameplay hotkeys");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".arena-menu[open]").count(),0,"Escape closes game menu");
      assert.equal(await menuCard.getAttribute("aria-pressed"),"true","closing menu preserves selection");
      assert.equal(await menu.evaluate(el=>document.activeElement===el),true,"menu returns focus");
      await menu.click();
      await menuCard.focus();
      assert.equal(await page.locator(".arena-menu[open]").count(),0,"leaving the game menu by keyboard focus closes it");
      await menuCard.click();
      assert.equal(await page.locator('.player-hand .playing-card[data-availability="playable"]').count(), 3,
        "all opening hand cards are legal at an empty pile");
      assert.match(await hand.first().getAttribute("aria-description"), /legal play/);
      assert.equal(await page.locator('.blind-under .playing-card[data-availability="neutral"]').count(), 3,
        "blind cards never receive legality hints");
      assert.equal(await page.locator(".game-table-shell").getAttribute("data-turn"), "self",
        "the highlighted player-turn treatment follows the authoritative state");
      assert.equal(await page.locator(".opponent-card-stack .hand-stack-count").first().textContent(), "3",
        "opponent hand count is visible independently of turn labels");
      const opponentArt = await page.locator(".opponent-up .mini-face").first()
        .evaluate(node => getComputedStyle(node).backgroundImage);
      assert.match(opponentArt, /(?:stack-(?:characters|refined)[^/]*|pileheads-under-five)\.webp/,
        "opponent face-up cards use the real public deck art");
      // Mobile can inspect real public face-ups without touching private hand
      // identities or the authoritative room state.
      const inspect=page.getByRole("button",{name:/Bot 1 face-up cards/});
      await page.locator('.player-hand .card-hit:not([aria-label^="DUMP"])').first().click();
      const hit=await inspect.boundingBox();
      assert.ok(hit && hit.height>=44 && hit.width>=44,"opponent inspector has a full touch target");
      await inspect.click();
      const publicCards=page.getByRole("dialog",{name:"Bot 1 face-up cards"});
      await publicCards.waitFor();
      assert.equal(await publicCards.locator(".playing-card:not(.is-back)").count(),3,
        "inspector shows exactly the publicly visible cards");
      assert.match(await publicCards.textContent(),/Hands and face-down cards stay private/);
      const closeInspector=publicCards.getByRole("button",{name:"Close",exact:true});
      await page.waitForFunction(()=>document.activeElement?.textContent==="Close"&&document.activeElement?.closest('[role="dialog"]')?.getAttribute("aria-label")==="Bot 1 face-up cards");
      // A browser or assistive technology may move focus outside a dialog.
      // Tab must recover it before any unrelated table action can be reached.
      await page.locator(".arena-menu summary").focus();
      await page.keyboard.press("Tab");
      assert.equal(await closeInspector.evaluate(el=>document.activeElement===el),true);
      await page.keyboard.press("Shift+Tab");
      assert.equal(await closeInspector.evaluate(el=>document.activeElement===el),true);
      await page.keyboard.press("p");
      assert.equal((await readGame(page)).moves,0,"table shortcuts must not play behind the opponent inspector");
      await page.keyboard.press("Escape");
      assert.equal(await publicCards.count(),0,"Escape closes public-card inspection");
      assert.equal(await inspect.evaluate(el=>document.activeElement===el),true,"closing inspection returns focus to the opener");
      // DUMP intentionally asks for a target in 3+ player matches. Avoid
      // assuming that the first randomly dealt card is a simple immediate play.
      const safeFirst = page.locator('.player-hand .card-hit:not([aria-label^="DUMP"])').first();
      assert.equal(await safeFirst.getAttribute("aria-pressed"),"true","closing the inspector preserves the previously selected card");
      const play = page.getByRole("button", { name: /Play cards/ });
      assert.equal(await play.isEnabled(), true, "first opening card is legal");
      assert.ok((await play.textContent()).includes("Play cards (1)"), "selected count is explicit in the primary action");
      const openingGame = await readGame(page);
      await play.click();
      await page.waitForFunction(() =>
        JSON.parse(localStorage.getItem("stack-next-local-save-v1") || "null")?.game?.moves >= 1
      );
      assert.equal(await page.locator(".pile-slot.played [data-arrival-motion]").count(), 0,
        "OS reduced motion prevents native card flights");
      await page.locator(".arena-menu summary").click();
      assert.equal(await page.getByRole("button",{name:/^Undo/}).count(),0);
      await page.keyboard.press("Escape");
      await page.keyboard.press("u");
      assert.ok((await readGame(page)).moves>=1,"the former shortcut cannot rewind play");
      await resumeFixture(page,openingGame);
      // Drag directly from a real card onto the center pile, without a Play click.
      const target = page.locator('[data-drop-target="pile"]');
      await page.locator('.player-hand .card-hit:not([aria-label^="DUMP"])').first().dragTo(target, { timeout: 10000 });
      await page.waitForFunction(() =>
        JSON.parse(localStorage.getItem("stack-next-local-save-v1") || "null")?.game?.moves >= 1
      );
      await resumeFixture(page,openingGame);
      // Releasing an actual captured-pointer drag outside the pile must
      // neither commit a move nor consume the next intentional tap.
      const cancellable=page.locator('.player-hand .card-hit:not([aria-label^="DUMP"])').first();
      await cancellable.dragTo(page.locator(".game-header .logo"), {timeout:10000});
      assert.equal((await readGame(page)).moves,0,
        "a missed drop cannot commit an out-of-bounds move");
      await cancellable.click();
      assert.equal(await cancellable.getAttribute("aria-pressed"),"true",
        "the next real tap must not be swallowed by the cancelled drag");
      await cancellable.click();
      assert.equal(await cancellable.getAttribute("aria-pressed"),"false",
        "subsequent taps retain normal selection behavior");
      // Interrupt an actual mouse drag by releasing pointer capture while
      // the mouse remains down. A later pointer-up over the pile must be inert.
      if(!device.mobile){
        const source=await cancellable.boundingBox(), pile=await target.boundingBox();
        assert.ok(source&&pile);
        await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
        await page.mouse.down();
        await page.mouse.move(pile.x+pile.width/2,pile.y+pile.height/2,{steps:8});
        await page.locator(".drag-ghost").waitFor();
        assert.equal(await page.locator(".drag-ghost").getAttribute("data-card-count"),"1","unselected card drag previews one card");
        await cancellable.evaluate(el=>{if(el.hasPointerCapture(1))el.releasePointerCapture(1);});
        // Chromium dispatches lostpointercapture at the next pointer event.
        await page.mouse.move(pile.x+pile.width/2+1,pile.y+pile.height/2);
        await page.locator(".drag-ghost").waitFor({state:"detached"});
        await page.mouse.up();
        assert.equal((await readGame(page)).moves,0,"lost capture cannot commit a move");
        await cancellable.click();
        assert.equal(await cancellable.getAttribute("aria-pressed"),"true","new pointer gesture works after capture loss");
        await cancellable.click();
        assert.equal(await cancellable.getAttribute("aria-pressed"),"false");
        const start=await cancellable.boundingBox(),end=await target.boundingBox();
        assert.ok(start&&end);
        await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
        await page.mouse.down();
        await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:8});
        await page.locator(".drag-ghost").waitFor();
        await page.keyboard.press("Escape");
        await page.locator(".drag-ghost").waitFor({state:"detached"});
        await page.mouse.up();
        assert.equal((await readGame(page)).moves,0,"Escape cancels a lifted card even over a legal pile");
        await cancellable.click();
        assert.equal(await cancellable.getAttribute("aria-pressed"),"true","fresh input works after Escape cancellation");
        await cancellable.click();
      }
      await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Rules",exact:true}).click();
      await page.getByRole("dialog", { name: "PILEHEADS quick rules" }).waitFor();
      assert.ok(await page.getByText("Final Duel:", { exact: false }).count(), "rules explain duel");
      await page.getByRole("button", { name: "Back to table" }).click();
      assert.equal(await page.getByRole("combobox", { name: "Deck style" }).count(),0);
      await page.evaluate(()=>localStorage.setItem("stack-next-deck-theme-v1","original"));
      assert.equal(await page.locator(".player-hand .playing-card.theme-refined").count(), 3);
      assert.equal(new URL(page.url()).hash,"#resume-local");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator(".game-table-shell").waitFor();
      assert.equal((await readGame(page)).moves, 0, "resume recovers saved state");
      assert.equal(await page.locator(".player-hand .playing-card.theme-refined").count(), 3);
      assert.equal(await page.evaluate(()=>localStorage.getItem("stack-next-deck-theme-v1")),"refined");
      const geometry = await page.evaluate(() => {
        // Atomic snapshot, not two async measurements while Motion is still
        // settling a restored hand.
        const hand = document.querySelector(".player-hand")?.getBoundingClientRect();
        const tabletop = document.querySelector(".tabletop")?.getBoundingClientRect();
        return hand && tabletop ? {
          handBottom: hand.bottom, tableBottom: tabletop.bottom,
          dockCount:document.querySelectorAll(".arena-action-lip").length
        } : null;
      });
      assert.ok(geometry && geometry.dockCount===0&&geometry.handBottom<=geometry.tableBottom+2,
        "ordinary play leaves the hand unobstructed: " + JSON.stringify(geometry));
      const drawBack = await page.locator(".pile-zone .playing-card.is-back .card-art").first()
        .evaluate(el => getComputedStyle(el).backgroundImage);
      assert.match(drawBack, /stack-back-v2\.webp/, "draw pile uses a real card back, not the face sprite");
      const viewport = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        page: document.documentElement.scrollWidth
      }));
      assert.ok(viewport.page <= viewport.viewport + 2,
        "table horizontally overflows: " + JSON.stringify(viewport));
      await page.screenshot({
        path: path.resolve(ROOT, "artifacts/next/local-" + device.width + ".png"),
        fullPage: true
      });
      assert.deepEqual(errors, [], "no local client exceptions");
      console.log("PASS Next local " + device.width + "x" + device.height +
        ": play, resume, themes, rules, layout");
    } finally { await context.close(); }
  }
}


async function adaptiveHandFitScenarios(browser) {
  const Engine = require("../dist/pilehead/engine.js");
  const cases = [
    {width:360,height:740,count:6},
    {width:360,height:740,count:9},
    {width:360,height:740,count:16},
    {width:360,height:740,count:24},
    {width:360,height:740,count:30},
    {width:360,height:740,count:36},
    {width:390,height:844,count:6},
    {width:390,height:844,count:16},
    {width:390,height:844,count:24},
    {width:390,height:844,count:36},
    {width:1280,height:860,count:24},
    {width:1280,height:860,count:36}
  ];
  for (const {width,height,count} of cases) {
    const game=Engine.create({players:2,seed:920000+count+width,endgameRule:"classic"});
    Engine.autoSetup(game,1);
    Engine.start(game);
    game.turn=0;
    const player=game.people[0];
    player.hand.push(...game.stock.splice(0,count-player.hand.length));
    Engine.invariant(game);
    const context=await browser.newContext({
      viewport:{width,height},isMobile:width<720,hasTouch:width<720,reducedMotion:"reduce"
    });
    await context.addInitScript(saved=>{
      localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game:saved}));
    },game);
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    try {
      await page.goto(WEB+"/play");
      await page.getByRole("button",{name:"Resume game"}).click();
      const cards=page.locator(".player-hand .card-hit");
      assert.equal(await cards.count(),count,"fixture must show every saved hand card");
      if(count>=9){
        assert.equal(await page.locator(".player-hand.is-spread").count(),0,"large hands start compact, with every card on screen");
      }
      await page.locator(".hand-stage").scrollIntoViewIfNeeded();
      await page.waitForFunction(expected=>{
        const hand=document.querySelector(".player-hand.is-adaptive");
        return hand?.children.length===expected && hand?.clientWidth>50;
      },count);
      // Let Motion settle before checking actual mobile hit regions.
      await page.waitForTimeout(120);
      const dimensions=await page.evaluate(()=>{
        const stage=document.querySelector(".hand-stage");
        const outer=stage.getBoundingClientRect();
        const hand=stage.querySelector(".player-hand");
        const cards=[...stage.querySelectorAll(".playing-card")].map(card=>{
          const r=card.getBoundingClientRect();
          const probe=document.elementFromPoint(r.left+Math.min(8,r.width/4),r.top+10);
          return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,
            accessible:probe===card.querySelector(".card-hit")||card.contains(probe)};
        });
        const table=document.querySelector(".tabletop").getBoundingClientRect();
        return {outer:{left:outer.left,right:outer.right,bottom:outer.bottom},
          hand:{width:hand.getBoundingClientRect().width,
            columns:Number(hand.dataset.handColumns),rows:Number(hand.dataset.handRows)},
          cards,tableBottom:table.bottom,dockCount:document.querySelectorAll(".arena-action-lip").length,
          viewport:document.documentElement.clientWidth,
          pageWidth:document.documentElement.scrollWidth};
      });
      assert.equal(dimensions.cards.length,count,"all hand cards are rendered");
      assert.ok(dimensions.cards.every(r=>r.left>=dimensions.outer.left-3 &&
        r.right<=dimensions.outer.right+3),
        "all full card faces stay within the hand container: "+
          JSON.stringify({width,count,stage:dimensions.outer,cards:dimensions.cards}));
      assert.ok(dimensions.cards.every(r=>r.accessible),
        "every overlapped card must retain a visible tap target: "+JSON.stringify({width,count}));
      assert.ok(dimensions.pageWidth<=dimensions.viewport+2,
        "no page horizontal overflow: "+JSON.stringify({width,count,dimensions}));
      assert.ok(dimensions.dockCount===0&&dimensions.tableBottom>=dimensions.outer.bottom-2,
        "the action panel may not cover an expanded hand");
      if(width<=390 && count>=16)
        assert.ok(dimensions.hand.rows>=2,"large hands must use compact overlapping rows");
      // Selecting the last card must not move *other* cards. Positions are
      // relative to the same hand container, so Playwright scroll-to-click
      // and visual viewport changes cannot generate false regressions.
      const stableCard=()=>page.evaluate(()=>{
        const stage=document.querySelector(".hand-stage").getBoundingClientRect();
        const rect=document.querySelector(".player-hand .playing-card").getBoundingClientRect();
        return {x:Math.round(rect.left-stage.left),y:Math.round(rect.top-stage.top)};
      });
      const beforeSelect=await stableCard();
      const last=cards.last();
      await last.click({position:{x:8,y:10}});
      assert.equal(await last.getAttribute("aria-pressed"),"true",
        "last hand card can be selected on mobile");
      await page.waitForTimeout(140);
      assert.deepEqual(await stableCard(),beforeSelect,
        "selection must not shake unrelated hand cards: "+JSON.stringify({width,count}));
      if(width===360 && (count===6||count===24||count===36)) {
        await page.screenshot({
          path:path.resolve(ROOT,"artifacts/next/adaptive-hand-"+width+"-"+count+".png"),
          fullPage:true
        });
      }
      if(width===360 && count===36) {
        await page.getByRole("button",{name:"Spread hand"}).click();
        const spread=page.locator(".player-hand.is-spread");
        assert.equal(await spread.locator(".card-hit").count(),36);
        assert.equal(await last.getAttribute("aria-pressed"),"true","changing view preserves selection");
        const geometry=await spread.evaluate(el=>{
          const cards=[...el.querySelectorAll(".playing-card")].map(card=>card.getBoundingClientRect());
          const overlaps=cards.some((a,i)=>cards.slice(i+1).some(b=>
            Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
            Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
          return {overlaps,scroll:el.scrollHeight,client:el.clientHeight,
            tableBottom:document.querySelector(".tabletop").getBoundingClientRect().bottom,
            stage:el.closest(".hand-stage").getBoundingClientRect().bottom};
        });
        assert.equal(geometry.overlaps,false,"spread cards never overlap");
        assert.ok(geometry.scroll>geometry.client && geometry.tableBottom>=geometry.stage-2,
          "spread is bounded and does not cover the action dock");
        await last.click();
        assert.equal(await last.getAttribute("aria-pressed"),"false","last card remains reachable");
        const pair=Engine.options(game,0).find(m=>m.type==="play"&&m.ids?.length===2);
        assert.ok(pair);
        await spread.locator('.playing-card[data-card-id="'+pair.ids[0]+'"] .card-hit').click();
        assert.equal(await spread.locator('.playing-card[data-card-id="'+pair.ids[1]+'"]').getAttribute("data-extends-selection"),"true");
        await spread.locator('.playing-card[data-card-id="'+pair.ids[1]+'"] .card-hit').click();
        assert.equal(await page.getByRole("button",{name:/Play cards/}).isEnabled(),true);
        await page.screenshot({path:path.resolve(ROOT,"artifacts/next/spread-hand-360-36.png"),fullPage:true});
        await page.getByRole("button",{name:"Spread hand"}).click();
        assert.equal(await page.locator(".player-hand.is-adaptive .playing-card.is-selected").count(),2);
        // Existing deterministic pair: lift vertically, then cancel without a move.
        const lift=page.locator(".player-hand.is-adaptive .playing-card.is-selected .card-hit").last();
        await lift.scrollIntoViewIfNeeded();
        const liftPoint=await lift.evaluate(el=>{
          const r=el.getBoundingClientRect();
          for(const fy of [.5,.3,.7])for(const fx of [.5,.15,.85]){
            const x=r.left+r.width*fx,y=r.top+r.height*fy;
            if(document.elementFromPoint(x,y)===el)return {x,y};
          }
          return null;
        });
        assert.ok(liftPoint,"selected group has a reachable card");
        const touch=await context.newCDPSession(page);
        await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[liftPoint]});
        for(let i=1;i<=5;i++)await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:liftPoint.x,y:liftPoint.y-i*9}]});
        const ghost=page.locator(".drag-ghost.is-group");
        await ghost.waitFor();
        assert.equal(await ghost.getAttribute("data-card-count"),"2");
        await touch.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
        await ghost.waitFor({state:"detached"});
        assert.equal(await page.locator(".player-hand.is-adaptive .playing-card.is-selected").count(),2);
        await page.getByRole("button",{name:"Clear 2"}).click();
        await page.getByRole("button",{name:"Spread hand"}).click();
        await page.getByRole("button",{name:"Sort hand"}).click();
        // Locate two real, adjacent matching hit targets in one visible row.
        // Scroll the containing row into view before measuring the touch path.
        const sweepPair=await spread.evaluate(el=>{
          const hits=[...el.querySelectorAll(".card-hit")];
          for(let i=0;i<hits.length-1;i++){
            const a=hits[i],b=hits[i+1],ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
            if(a.getAttribute("aria-label")===b.getAttribute("aria-label")&&Math.abs(ar.top-br.top)<2)
              return [a.closest(".playing-card").dataset.cardId,b.closest(".playing-card").dataset.cardId];
          }
          return null;
        });
        assert.ok(sweepPair,"sorted large hand contains a same-row matching pair");
        const sweepStart=spread.locator('.playing-card[data-card-id="'+sweepPair[0]+'"] .card-hit');
        const sweepEnd=spread.locator('.playing-card[data-card-id="'+sweepPair[1]+'"] .card-hit');
        await sweepStart.scrollIntoViewIfNeeded();
        await sweepEnd.scrollIntoViewIfNeeded();
        const points=await page.evaluate(([a,b])=>{
          const first=document.querySelector('.playing-card[data-card-id="'+a+'"] .card-hit');
          const second=document.querySelector('.playing-card[data-card-id="'+b+'"] .card-hit');
          const ar=first.getBoundingClientRect(),br=second.getBoundingClientRect();
          for(const fraction of [.5,.3,.7]){
            const y=ar.top+ar.height*fraction,x=ar.left+ar.width/2,ex=br.left+br.width/2;
            if(document.elementFromPoint(x,y)===first&&document.elementFromPoint(ex,y)===second)return {x,y,ex};
          }
          return null;
        },sweepPair);
        assert.ok(points,"both sweep endpoints are visible and hit-testable");
        const {x,y,ex}=points;
        await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
        for(let i=1;i<=8;i++)await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(ex-x)*i/8,y}]});
        await page.waitForFunction(()=>document.querySelectorAll('[data-sweep-preview="true"]').length>=2);
        await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
        await sweepStart.waitFor();
        assert.equal(await sweepStart.getAttribute("aria-pressed"),"true");
        assert.equal(await sweepEnd.getAttribute("aria-pressed"),"true");
        assert.equal(await page.locator(".player-hand.is-spread .playing-card.is-selected").count(),2);
        assert.equal(await page.locator(".drag-ghost").count(),0);
        assert.equal(await page.locator('[data-sweep-preview="true"]').count(),0);
        await touch.detach();
      }
      assert.deepEqual(errors,[],"adaptive layout must not crash the client");
      console.log("PASS adaptive hand: "+count+" cards fitted at "+width+
        "px ("+dimensions.hand.rows+" rows)");
    } finally {await context.close()}
  }
}

async function assertHeaderControlsDoNotOverlap(page,label) {
  await page.evaluate(async()=>{await document.fonts.ready;});
  const geometry=await page.evaluate(()=>{
    const header=document.querySelector(".game-header");
    const box=el=>{const r=el.getBoundingClientRect();return {
      label:el.getAttribute("aria-label")||el.textContent?.trim()||el.className,
      left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
    const controls=[header.querySelector(".stack-site-brand"),
      ...header.querySelectorAll(".game-head-actions > *")].filter(el=>el&&el.getClientRects().length);
    return {header:box(header),controls:controls.map(box)};
  });
  const {header,controls}=geometry;
  assert.ok(controls.length>=2,label+" expected compact game-header controls");
  assert.equal(await page.locator(".arena-menu summary").count(),1,"compact game menu exists");
  assert.equal(await page.locator(".arena-menu[open]").count(),0,"menu closed by default");
  for(const a of controls){
    assert.ok(a.left>=header.left-1&&a.right<=header.right+1,
      label+" header control exceeds available width: "+JSON.stringify(geometry));
  }
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
    const a=controls[i],b=controls[j];
    const overlapX=Math.min(a.right,b.right)-Math.max(a.left,b.left);
    const overlapY=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    assert.ok(overlapX<=1||overlapY<=1,label+" header controls overlap: "+JSON.stringify({a,b}));
  }
}
async function viewportResilienceScenarios(browser) {
  // These are emulated browser sizes, not physical device performance data.
  for(const device of [
    {width:430,height:932,mobile:true,fit:true},
    {width:1280,height:800,mobile:false,fit:true},
    {width:320,height:640,mobile:true,fit:false},
    {width:740,height:360,mobile:true,fit:false}
  ]){
    const context=await browser.newContext({viewport:{width:device.width,height:device.height},
      isMobile:device.mobile,hasTouch:device.mobile,reducedMotion:"reduce"});
    const page=await context.newPage();
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    try{
      await page.goto(WEB+"/play");
      await page.getByRole("button",{name:"Choose my opening cards first"}).click();
      if(device.fit) await assertOrdinaryViewport(page,"extended setup "+device.width+"x"+device.height);
      await page.getByRole("button",{name:"Start round"}).click();
      await page.getByRole("heading",{name:"Your move."}).waitFor();
      if(device.fit) await assertOrdinaryViewport(page,"extended play "+device.width+"x"+device.height);
      await assertHeaderControlsDoNotOverlap(page,"extended play "+device.width+"x"+device.height);
      const card=page.locator(".player-hand .card-hit").first();
      await card.scrollIntoViewIfNeeded();
      const rect=await card.boundingBox();
      assert.ok(rect&&rect.width>0&&rect.height>0);
      if(device.mobile) await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      else await card.click();
      assert.equal(await card.getAttribute("aria-pressed"),"true","physical pointer input selects a real card");
      const geometry=await page.evaluate(()=>{
        const hand=document.querySelector(".hand-stage").getBoundingClientRect();
        const table=document.querySelector(".tabletop").getBoundingClientRect();
        return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,hand:hand.bottom,tableBottom:table.bottom,dockCount:document.querySelectorAll(".arena-action-lip").length};
      });
      assert.ok(geometry.scrollWidth<=geometry.width+2,"no horizontal overflow "+JSON.stringify({device,geometry}));
      assert.ok(geometry.dockCount===0&&geometry.tableBottom>=geometry.hand-2,"ordinary play has no dock over the hand");
      await page.getByRole("button",{name:/Play cards/}).click();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.moves>=1);
      await page.screenshot({path:path.resolve(ROOT,"artifacts/next/resilience-"+device.width+"x"+device.height+".png"),fullPage:true});
      assert.deepEqual(errors,[]);
      console.log("PASS viewport resilience "+device.width+"x"+device.height+" "+JSON.stringify(geometry));
    }finally{await context.close();}
  }
}
async function seatLayoutScenarios(browser) {
  for (const players of [2, 3, 4, 5]) {
    const context = await browser.newContext({
      viewport: {width:360,height:740},isMobile:true,hasTouch:true,
      reducedMotion:"reduce"
    });
    const page = await context.newPage();
    try {
      await page.goto(WEB + "/play");
      await startUncoachedTable(page,players);
      await assertOrdinaryViewport(page, players+"-seat local setup");
      await page.getByRole("button", {name:"Start round"}).click();
      await assertOrdinaryViewport(page, players+"-seat local play");
      assert.equal(await page.locator(".opponent-seat").count(), players - 1,
        "the correct number of opponents must appear");
      const measurements = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        width: document.documentElement.scrollWidth,
        opponentCount: document.querySelectorAll(".opponent-seat").length,
        cards: document.querySelectorAll(".player-hand .playing-card").length
      }));
      assert.ok(measurements.width <= measurements.viewport + 2,
        players + "-seat match overflows narrow mobile: " + JSON.stringify(measurements));
      assert.ok(measurements.cards > 0, "own hand is present");
      const fans=await page.locator(".opponent-card-stack").evaluateAll(stacks=>stacks.map(stack=>{
        const backs=[...stack.querySelectorAll(".hand-back")];
        const count=Number(stack.querySelector(".hand-stack-count").textContent);
        const row=stack.closest(".opponent-seat").querySelector(".opponent-up").getBoundingClientRect();
        return count>=0 && backs.length===Math.min(count,7) && stack.clientHeight>0 &&
          backs.every(back=>{
            const box=back.getBoundingClientRect();
            return box.width>0 && box.bottom<=row.top+2 && !back.hasAttribute("data-card-id") &&
              getComputedStyle(back).backgroundImage.includes("stack-back");
          });
      }));
      assert.ok(fans.length===players-1 && fans.every(Boolean),"each opponent has a visible private hand separate from the public cards");
      if(players===5) {
        await page.screenshot({
          path:path.resolve(ROOT,"artifacts/next/five-players-360.png"),fullPage:true
        });
        await page.screenshot({path:path.resolve(ROOT,"artifacts/next/five-players-360-viewport.png")});
      }
      console.log("PASS Next local: " + players + " seats on 360px mobile without overflow");
    } finally {await context.close()}
  }

  for(const players of [4,5]){
    const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:"reduce"});
    try{
      const page=await context.newPage();
      await page.goto(WEB+"/play");
      await startUncoachedTable(page,players);
      await page.getByRole("button",{name:"Start round"}).click();
      await assertOrdinaryViewport(page,players+"-seat desktop play");
      const seats=await page.locator(".opponent-seat").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
      const pile=await page.locator(".table-center").boundingBox();
      assert.ok(seats[0].x+seats[0].w<=pile.x+2,"left player sits outside center cluster");
      assert.ok(seats.at(-1).x>=pile.x+pile.width-2,"right player sits outside center cluster");
      if(players===5)assert.ok(seats[1].x+seats[1].w<=seats[2].x+2,"upper opponents have separate non-overlapping seats");
      await page.screenshot({path:path.resolve(ROOT,"artifacts/next/arena-desktop-"+players+"-players.png"),fullPage:true,animations:"disabled"});
    }finally{await context.close()}
  }
}

async function onlineScenarios(browser, server) {
  const hostCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const guestCtx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  const host = await hostCtx.newPage(), guest = await guestCtx.newPage();
  // Capture the real browser sockets without changing the WebSocket protocol.
  // Closing a socket must recover automatically with the same seat/session.
  await host.addInitScript(() => {
    const Native = window.WebSocket;
    window.__stackTestSockets = [];
    window.WebSocket = class TrackedSocket extends Native {
      constructor(...args) {
        super(...args);
        window.__stackTestSockets.push(this);
      }
    };
  });
  const errors = [];
  for (const page of [host, guest]) page.on("pageerror", e => errors.push(e.message));
  try {
    // Only the test host sees an enabled waitlist. No signup can reach a server.
    await host.route("**/api/growth?status=1",route=>route.fulfill({json:{
      waitlist:true,postRoundCapture:true,privacyUrl:"/privacy",noticeVersion:"test-round"
    }}));
    await host.route("**/api/growth",route=>route.fulfill({json:{ok:true}}));
    await host.goto(WEB + "/play");
    await host.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await host.getByRole("textbox", { name: "Your name" }).fill("Host");
    await host.getByRole("button", { name: /Create a room/ }).click();
    await host.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/, { timeout: 14000 });
    const code = new URL(host.url()).searchParams.get("room");
    assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
    // Invite-copy is a real user action and must produce a usable room URL,
    // not merely change its button label or depend on browser alerts.
    await hostCtx.grantPermissions(["clipboard-read","clipboard-write"], {origin:WEB});
    await host.getByRole("button", {name:"Copy invitation for room " + code}).click();
    await host.getByText("Copied",{exact:true}).waitFor();
    const invite = await host.evaluate(() => navigator.clipboard.readText());
    assert.equal(invite, WEB + "/play?room=" + code + "&utm_source=player_share&utm_medium=referral&utm_campaign=playtest", "invite URL is shareable and categorized");
    await guest.goto(WEB + "/play?room=" + code);
    await guest.getByRole("textbox", { name: "Your name" }).fill("Guest");
    await guest.getByRole("button", { name: "Join table" }).click();
    await guest.getByRole("button", { name: "I'm ready" }).waitFor();
    // Settings are server-owned, host-only during setup, and off by default.
    await host.locator(".arena-menu summary").click();
    await host.getByRole("button",{name:"Settings",exact:true}).click();
    const hostRule = host.getByRole("dialog", { name: "Game settings" }).getByRole("checkbox",{name:/Final Duel/i});
    assert.equal(await hostRule.isChecked(), false, "online Final Duel starts OFF");
    await hostRule.check();
    await host.getByRole("dialog", { name: "Game settings" })
      .getByRole("button", { name: "Back to table" }).click();
    await host.waitForFunction(() => {
      const element = document.querySelector(".game-header");
      return !!element && !document.querySelector('[role="dialog"]');
    });
    await guest.locator(".arena-menu summary").click();
    await guest.getByRole("button",{name:"Settings",exact:true}).click();
    const guestRule = guest.getByRole("dialog", { name: "Game settings" }).getByRole("checkbox",{name:/Final Duel/i});
    await guest.waitForFunction(() => {
      const box = document.querySelector('.game-modal [type="checkbox"]');
      return !!box && box.checked && box.disabled;
    }, null, { timeout: 14000 });
    await guest.getByRole("dialog", { name: "Game settings" })
      .getByRole("button", { name: "Back to table" }).click();
    await host.locator(".arena-menu summary").click();
    await host.getByRole("button",{name:"Settings",exact:true}).click();
    await host.getByRole("dialog", { name: "Game settings" }).getByRole("checkbox",{name:/Final Duel/i}).uncheck();
    await host.getByRole("dialog", { name: "Game settings" })
      .getByRole("button", { name: "Back to table" }).click();
    await guest.locator(".arena-menu summary").click();
    await guest.getByRole("button",{name:"Settings",exact:true}).click();
    await guest.waitForFunction(() => {
      const box = document.querySelector('.game-modal [type="checkbox"]');
      return !!box && !box.checked && box.disabled;
    }, null, { timeout: 14000 });
    await guest.getByRole("dialog", { name: "Game settings" })
      .getByRole("button", { name: "Back to table" }).click();

    // The full online header is wider than the offline one; prevent
    // overflow-induced scroll/visual viewport hit-testing bugs at 360px.
    for (const [browser, label] of [[host, "host"], [guest, "guest"]]) {
      const geometry = await browser.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth
      }));
      assert.ok(geometry.scrollWidth <= geometry.viewport + 2,
        label + " online room overflows its viewport: " + JSON.stringify(geometry));
    }
    await assertOrdinaryViewport(host, "online host setup");
    await assertOrdinaryViewport(guest, "online guest setup");
    await host.screenshot({path:path.resolve(ROOT,"artifacts/next/setup-host.png"),fullPage:true});
    await guest.screenshot({path:path.resolve(ROOT,"artifacts/next/setup-guest.png"),fullPage:true});
    // Regression: the opponent's Ready button must remain a real tap target
    // even after the host receives a revision and updates the lobby.
    async function assertReadyTapTarget(page, label) {
      // Playwright trial-click performs the same scroll and hit testing as a
      // human tap but does not commit Ready. elementFromPoint on an offscreen
      // button is not a meaningful clickability test.
      try {
        await page.getByRole("button", { name: "I'm ready" })
          .click({ trial: true, timeout: 8000 });
      } catch (error) {
        throw new Error(label + " Ready is not an actionable mobile tap target", { cause: error });
      }
    }
    await assertReadyTapTarget(host, "Host");
    await assertReadyTapTarget(guest, "Guest");
    await host.getByRole("button", { name: "I'm ready" }).click();
    await assertReadyTapTarget(guest, "Guest after host Ready");
    await guest.getByRole("button", { name: "I'm ready" }).click({timeout:12000});
    const start = host.getByRole("button", { name: "Start round" });
    await start.waitFor({ state: "visible" });
    await host.waitForFunction(() =>
      [...document.querySelectorAll("button")].some(b => b.textContent === "Start round" && !b.disabled),
      null, { timeout: 14000 });
    await start.click();
    await host.getByRole("heading", { name: "Your move." }).waitFor({ timeout: 14000 });
    await host.locator(".connection-chip.is-online").waitFor({ timeout: 12000 });
    await host.evaluate(() => window.__stackTestSockets.at(-1).close());
    await host.locator(".connection-chip.is-offline").waitFor({ timeout: 4000 });
    await host.locator(".connection-chip.is-online").waitFor({ timeout: 10000 });
    assert.ok(await host.evaluate(() => window.__stackTestSockets.length) >= 2,
      "live room should establish a replacement WebSocket without reload");
    // Foreground/network restoration should request a fresh snapshot
    // immediately rather than wait for the connected 9.5s polling interval.
    for(const event of ["visibilitychange","online","pageshow"]){
      await Promise.all([
        host.waitForRequest(req=>req.url().endsWith("/api/pilehead")&&
          req.method()==="POST"&&req.postDataJSON()?.action==="state",{timeout:3500}),
        host.evaluate(kind=>{
          if(kind==="visibilitychange")document.dispatchEvent(new Event(kind));
          else if(kind==="pageshow")window.dispatchEvent(new PageTransitionEvent(kind,{persisted:true}));
          else window.dispatchEvent(new Event(kind));
        },event)
      ]);
    }
    assert.ok(await host.getByRole("heading",{name:"Your move."}).isVisible(),
      "foreground refresh preserves the current seat and turn");
    // A transient read failure must not leave the HUD in a permanent error
    // state while the table revision and cards legitimately remain unchanged.
    let failState=true;
    const interceptState=async route=>{
      const req=route.request();
      if(failState&&req.method()==="POST"&&req.postDataJSON()?.action==="state"){
        await route.fulfill({status:503,json:{ok:false,error:"service_unavailable"},
          headers:{"access-control-allow-origin":WEB,"access-control-allow-credentials":"true"}});
      }else await route.continue();
    };
    await host.route(API+"/api/pilehead",interceptState);
    await host.evaluate(()=>window.dispatchEvent(new Event("online")));
    await host.locator(".connection-chip").filter({hasText:"Sync interrupted"}).waitFor({timeout:6000});
    failState=false;
    await host.evaluate(()=>window.dispatchEvent(new Event("online")));
    await host.locator(".connection-chip.is-online").waitFor({timeout:6000});
    assert.equal(await host.locator(".connection-chip").textContent(),"Live","successful unchanged state clears stale error status");
    await host.unroute(API+"/api/pilehead",interceptState);
    await host.screenshot({path:path.resolve(ROOT,"artifacts/next/online-host.png"),fullPage:true});
    await guest.locator(".player-hand .playing-card").first().waitFor();

    const guestView = await guest.evaluate(async args => {
      const token = localStorage.getItem("stack-next-room-" + args.code);
      const response = await fetch(args.endpoint + "/api/pilehead", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ action: "state", code: args.code })
      });
      return { token, status: response.status, data: await response.json() };
    }, { code, endpoint: API });
    assert.equal(guestView.status, 200, "CORS + authenticated state");
    assert.equal(guestView.data.game.players[0].hand, undefined, "other player's hand must be private");
    assert.equal(guestView.data.game.players[0].blindSlots, undefined, "blind card identities must be private");
    assert.ok(Array.isArray(guestView.data.game.players[1].hand));
    assert.ok(!host.url().includes(guestView.token), "no bearer token in room link");

    await guest.locator(".arena-menu summary").click();
    await guest.getByRole("button", { name: "React fire" }).click();
    await host.locator(".opponent-seat .seat-reaction").first().waitFor({ timeout: 12000 });
    // Incoming reactions can be muted immediately, without a room mutation.
    await host.locator(".arena-menu summary").click();
    await host.getByRole("button",{name:"Settings",exact:true}).click();
    const mute=host.getByRole("checkbox",{name:/Mute opponent reactions/});
    await mute.check();
    await host.locator(".opponent-seat .seat-reaction").first().waitFor({state:"detached"});
    assert.equal(await host.evaluate(()=>localStorage.getItem("stack-mute-reactions-v1")),"true");
    assert.equal(await guest.evaluate(()=>localStorage.getItem("stack-mute-reactions-v1")),null,"mute remains local to the player");
    await mute.uncheck();
    assert.equal(await host.evaluate(()=>localStorage.getItem("stack-mute-reactions-v1")),"false");
    await host.getByRole("button",{name:"Back to table"}).click();

    await host.locator(".player-hand .card-hit").first().click();
    const selectedBefore=host.locator(".player-hand .playing-card.is-selected");
    await selectedBefore.waitFor();
    server.send({type:"selection-revision",code});
    await host.locator(".opponent-seat").getByText("Guest synced",{exact:true}).waitFor({timeout:14000});
    assert.equal(await selectedBefore.count(),1,"a legal selection survives unrelated authoritative revisions");
    await host.getByRole("button", { name: /Play cards/ }).click();
    // The authoritative pile is visible immediately on both displays.
    // A duplicate flying card would imply the actor played twice.
    // The Take button exists even while disabled. Wait for both actually
    // committed table snapshots, rather than asserting during socket transit.
    await Promise.all([host,guest].map(page=>page.waitForFunction(()=>
      document.querySelectorAll(".pile-slot.played .pile-layer").length > 0,
      null,{timeout:14000})));
    const views=await Promise.all([host,guest].map(page=>page.evaluate(()=>({
      pile:document.querySelectorAll(".pile-slot.played .pile-layer").length,
      ghosts:document.querySelectorAll(".move-story-flight").length,
      obsolete:document.querySelectorAll('.move-story-overlay[data-kind="number"]').length
    }))));
    assert.ok(views[0].pile>0 && views[0].pile===views[1].pile,
      "both players must see the same actual played pile");
    assert.ok(views.every(view=>view.ghosts===0 && view.obsolete===0),
      "ordinary cards must not spawn duplicate or delayed animations");
    console.log("PASS Next multiplayer: synchronized real played pile without ghosts");
    await host.getByRole("button", { name: "SNAP" }).waitFor({ timeout: 10000 });
    await guest.getByRole("button", { name: "Take pile" }).waitFor({ timeout: 12000 });
    // Capture transient pickup effects on both clients before committing.
    // The remote cue can disappear while Playwright awaits the other client.
    await Promise.all([armMotionCapture(host),armMotionCapture(guest)]);
    assert.equal(await guest.locator(".pile-action-bar").getByRole("button",{name:"Take pile",exact:true}).count(),1,"collect is in the pile controls");
    await guest.getByRole("button", { name: "Take pile" }).click();
    await Promise.all([host,guest].map(page=>page.waitForFunction(()=>
      window.__stackMotionSamples?.some(scene=>scene.kind==="pickup"),
      null,{timeout:8500})));
    const remotePickup=await host.evaluate(()=>
      window.__stackMotionSamples.find(scene=>scene.kind==="pickup"));
    assert.ok(remotePickup.hasTransfer && remotePickup.transferBackCount===1,
      "remote player sees an opaque pile transfer to the recipient's hand");
    console.log("PASS Next multiplayer motion: pickup is visible on both screens");
    await host.getByRole("button", { name: "SNAP" }).waitFor({ state: "hidden", timeout: 13000 });
    await guest.reload({ waitUntil: "domcontentloaded" });
    await guest.locator(".tabletop").waitFor({ timeout: 14000 });
    assert.ok(await guest.locator(".player-hand .playing-card").count() > 0,
      "reconnect restores seat");
    // A real server-side finish should render the same results to both seats,
    // and the existing room/session must survive a rematch.
    const legalCard=host.locator('.player-hand .playing-card[data-availability="playable"] .card-hit').first();
    // The prior pickup gave the host a turn; an empty pile makes its hand legal.
    await legalCard.click();
    await host.locator(".player-hand .playing-card.is-selected").waitFor();
    // A remote finish while the guest reads settings must not steal dialog
    // focus, and closing settings must still announce the fresh result.
    await guest.locator(".arena-menu summary").click();
    await guest.getByRole("button",{name:"Settings",exact:true}).click();
    const guestSettings=guest.getByRole("dialog",{name:"Game settings"});
    await guestSettings.waitFor();
    server.send({ type: "finish", code });
    await host.getByRole("button", { name: "Play another round" }).waitFor({ timeout: 16000 });
    assert.equal(await host.locator(".player-hand .playing-card.is-selected").count(),0,
      "a phase change discards any selection from the previous playable state");
    await host.getByRole("region", { name: "Round results" }).waitFor();
    await guest.getByRole("region",{name:"Round results"}).waitFor();
    assert.equal(await guestSettings.evaluate(el=>el.contains(document.activeElement)),true,"remote finish preserves active dialog focus");
    await guestSettings.getByRole("button",{name:"Back to table"}).click();
    await guest.waitForFunction(()=>document.activeElement===document.querySelector(".results-overlay h2"),null,{timeout:5000});
    const recap=host.getByRole("region",{name:"Battle recap"});
    await recap.getByText("Your place",{exact:true}).waitFor();
    assert.equal(await recap.getByText("Table plays",{exact:true}).count(),1);
    assert.equal(await recap.getByText("Cards burned",{exact:true}).count(),1);
    assert.equal(await recap.getByText("Private · human table",{exact:true}).count(),1);
    assert.equal(await host.locator(".results-standings li[data-self=\"true\"]").count(),1);
    assert.equal(await host.locator(".results-overlay h2").evaluate(el=>document.activeElement===el),true,
      "newly finished round focuses the result without stealing focus during hydration");
    await host.waitForFunction(()=>{
      const el=document.querySelector(".results-overlay");
      return el&&Number(getComputedStyle(el).opacity)>=.99&&!document.querySelector(".move-story-overlay");
    },null,{timeout:4000});
    assert.ok(await host.locator(".results-overlay h2").isVisible(),"result heading is visible before evidence capture");
    const resultsGeometry = await host.evaluate(() => {
      const table = document.querySelector(".tabletop").getBoundingClientRect();
      const result = document.querySelector(".results-overlay").getBoundingClientRect();
      return {
        deltaX: Math.abs((result.left + result.width / 2) - (table.left + table.width / 2)),
        deltaY: Math.abs((result.top + result.height / 2) - (table.top + table.height / 2)),
        resultWidth: result.width, tableWidth: table.width,
        innerScroll:document.querySelector(".results-overlay").scrollHeight-document.querySelector(".results-overlay").clientHeight,
        overflow:getComputedStyle(document.querySelector(".results-overlay")).overflowY
      };
    });
    assert.ok(resultsGeometry.deltaX < 10,
      "round results must be horizontally centered in the table: " + JSON.stringify(resultsGeometry));
    assert.equal(resultsGeometry.overflow,"visible","results use document scroll, not a nested scroller");
    assert.ok(resultsGeometry.innerScroll<=2,"all result sections participate in normal flow");
    assert.ok(resultsGeometry.resultWidth <= resultsGeometry.tableWidth,
      "round results must fit in mobile table");
    await host.screenshot({path:path.resolve(ROOT,"artifacts/next/online-results.png"),fullPage:true});
    const offer=host.locator(".round-deck");
    await offer.waitFor({timeout:8000});
    // Local CSS iteration: STACK_ACCEPTANCE_SCENARIO=online ROUND_PREVIEW=1 node tests/stack-next-browser.cjs
    // Open artifacts/next/deck-*.html and refresh after editing round-jungle.css.
    // Only the result subtree from the isolated mock game is serialized.
    const captureRound=async name=>{
      if(process.env.ROUND_PREVIEW==="1"){
        const snapshot=await host.locator(".results-overlay").evaluate(el=>{
          const root=el.cloneNode(true);
          root.querySelectorAll("script,iframe,form input[type=hidden]").forEach(node=>node.remove());
          root.querySelectorAll("a").forEach(a=>a.removeAttribute("href"));
          root.querySelectorAll("input").forEach(input=>input.removeAttribute("value"));
          const css=Array.from(document.styleSheets).flatMap(sheet=>{
            try{return Array.from(sheet.cssRules,r=>r.cssText)}catch{return []}
          }).filter(rule=>!rule.includes("[data-jungle]")&&!rule.includes("round-stamp")&&!rule.includes("round-pop")).join("\n");
          return {css,markup:root.outerHTML};
        });
        const assets="../../apps/web/public/";
        const localize=css=>css.replace(/url\((["']?)\/(?!\/)/g,"url($1"+assets);
        const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
          <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' file:; img-src file: data:; font-src file: data:; form-action 'none'">
          <style>${localize(snapshot.css)}</style>
          <link rel="stylesheet" href="../../apps/web/app/round-jungle.css">
          <style>.results-overlay{--winner:url('${assets}round-jungle.webp');--back-art:url('${assets}stack-media/cards/back-140.webp');--three-art:url('${assets}stack-media/cards/face-2-140.webp');--burn-art:url('${assets}stack-media/cards/face-14-140.webp')}</style>
          <main class="game-shell game-table-shell arena-v2" data-phase="over"><div class="tabletop arena-surface">${snapshot.markup}</div></main>`;
        fs.writeFileSync(path.resolve(ROOT,"artifacts/next/"+name+".html"),html);
      }
      await host.screenshot({path:path.resolve(ROOT,"artifacts/next/"+name+".png"),fullPage:true,animations:"disabled"});
      assert.ok(await host.locator(".results-overlay").evaluate(el=>el.scrollWidth<=el.clientWidth+2),"round fits width: "+name);
    };
    const initialSize=host.viewportSize();
    for(const width of [320,390,1280]){
      await host.setViewportSize({width,height:800});
      await captureRound("deck-banner-"+width);
    }
    await host.setViewportSize(initialSize);
    await offer.click();
    const updateForm=host.getByRole("form",{name:"Physical deck updates"});
    await updateForm.waitFor();
    await captureRound("deck-open");
    await updateForm.getByRole("textbox",{name:"Email address"}).fill("round@example.invalid");
    await updateForm.getByRole("checkbox").check();
    await updateForm.getByRole("button",{name:"Notify me"}).click();
    await host.getByRole("heading",{name:"Check your inbox."}).waitFor({timeout:6000});
    await captureRound("deck-confirmation");
    if(process.env.ROUND_PREVIEW==="1" && process.env.STACK_ACCEPTANCE_SCENARIO==="online")return;

    await host.emulateMedia({reducedMotion:"reduce"});
    await host.waitForFunction(()=>getComputedStyle(document.querySelector(".results-overlay")).animationName==="none");
    assert.ok(await host.locator(".results-overlay h2").isVisible(),
      "reduced motion must preserve the result content without an entrance animation");
    await host.getByRole("button", { name: "Play another round" }).click();
    await host.getByRole("button", { name: "Deal again" }).click();
    // Every human confirms before the server deals the next round.
    await host.getByRole("button", { name: "Cancel ready" }).waitFor();
    assert.equal((await host.locator(".game-table-shell").getAttribute("data-phase")),"over","one confirmation must not deal");
    await guest.getByRole("button", { name: "Play another round" }).click();
    await guest.getByRole("button", { name: "Deal again" }).click();
    await host.getByRole("button", { name: "I'm ready" }).waitFor({ timeout: 15000 });
    assert.equal(new URL(host.url()).searchParams.get("room"), code,
      "rematch must preserve private room identity");
    await host.locator(".arena-menu summary").click();
    await host.getByRole("button",{name:"Settings",exact:true}).click();
    assert.equal(await host.getByRole("dialog", { name: "Game settings" })
      .getByRole("checkbox",{name:/Final Duel/i}).isChecked(), false,
      "room rematch must preserve the authoritative Classic rule");
    await host.getByRole("dialog", { name: "Game settings" })
      .getByRole("button", { name: "Back to table" }).click();
    assert.deepEqual(errors, [], "no multiplayer client exceptions");
    console.log("PASS Next online: dual mobile seats, CORS, private hands, SNAP race, reconnect");
  } finally { await Promise.all([hostCtx.close(), guestCtx.close()]); }
}
/**
 * Actual same-origin multiplayer in 3- and 5-seat rooms. Two independent
 * mobile browser profiles are human players, remaining seats are server bots.
 * This covers the seat layout, private-hand contract, independent deck themes
 * and WebSocket/lobby start without fabricating client-side game state.
 */
async function onlineMixedSeatScenarios(browser) {
  for (const seats of [3,5]) {
    const hostCtx = await browser.newContext({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      reducedMotion:"reduce"
    });
    const guestCtx = await browser.newContext({
      viewport:{width:360,height:740},isMobile:true,hasTouch:true,
      reducedMotion:"reduce"
    });
    const host=await hostCtx.newPage(),guest=await guestCtx.newPage();
    const errors=[];
    for(const page of [host,guest])page.on("pageerror",e=>errors.push(e.message));
    try {
      await host.goto(WEB+"/play");
      await host.locator('.lobby-mode-switch [data-mode="friends"]').click();
      await host.getByRole("textbox",{name:"Your name"}).fill("Host "+seats);
      if((await host.locator(".lobby-table-options").getAttribute("open"))===null)await host.locator(".lobby-table-options summary").click();
      await host.getByRole("combobox",{name:"Humans"}).selectOption("2");
      await host.getByRole("combobox",{name:"Bots"}).selectOption(String(seats-2));
      await host.getByRole("button",{name:/Create a room/}).click();
      await host.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/,{timeout:14000});
      const code=new URL(host.url()).searchParams.get("room");
      await guest.goto(WEB+"/play?room="+code);
      await guest.getByRole("textbox",{name:"Your name"}).fill("Guest "+seats);
      await guest.getByRole("button",{name:"Join table"}).click();
      await guest.getByRole("button",{name:"I'm ready"}).waitFor({timeout:12000});
      await host.getByRole("button",{name:"I'm ready"}).click();
      await guest.getByRole("button",{name:"I'm ready"}).click();
      const start=host.getByRole("button",{name:"Start round"});
      await start.waitFor({state:"visible",timeout:12000});
      await host.waitForFunction(() => {
        const button=[...document.querySelectorAll("button")]
          .find(b=>b.textContent==="Start round");
        return !!button && !button.disabled;
      },null,{timeout:14000});
      await start.click();

      // Poll the *real* room API until the server commits play phase. UI
      // rendering follows the same snapshots; bot moves may occur at any time.
      async function getRoomState(page){
        return page.evaluate(async code=>{
          const token=localStorage.getItem("stack-next-room-"+code);
          const response=await fetch("/api/pilehead",{
            method:"POST",headers:{"Content-Type":"application/json",
              Authorization:"Bearer "+token},
            body:JSON.stringify({action:"state",code})
          });
          return response.json();
        },code);
      }
      await Promise.all([host,guest].map(page=>page.waitForFunction(async code=>{
        const token=localStorage.getItem("stack-next-room-"+code);
        if(!token)return false;
        const response=await fetch("/api/pilehead",{
          method:"POST",headers:{"Content-Type":"application/json",
            Authorization:"Bearer "+token},
          body:JSON.stringify({action:"state",code})
        });
        const payload=await response.json();
        return payload.ok===true&&payload.game?.phase==="play";
      },code,{timeout:16000})));
      await Promise.all([host,guest].map(page=>page.waitForFunction(expected=>
        document.querySelectorAll(".opponent-seat").length===expected,
        seats-1,{timeout:13000})));

      assert.equal(await guest.getByRole("combobox",{name:"Deck style"}).count(),0);
      assert.ok(await guest.locator(".player-hand .playing-card.theme-refined").count()>0);
      assert.ok(await host.locator(".player-hand .playing-card.theme-refined").count()>0,"all live players use the official deck");

      for(const [page,label,expectedSeat] of [
        [host,"host",0],[guest,"guest",1]]) {
        const state=await getRoomState(page);
        assert.equal(state.ok,true,label+" remains authenticated");
        assert.equal(state.me,expectedSeat,"each browser keeps its own human seat");
        assert.equal(state.game.players.length,seats);
        assert.equal(state.game.botSeats.length,seats-2);
        assert.ok(Array.isArray(state.game.players[expectedSeat].hand),
          "only the own hand is visible");
        for(const player of state.game.players.filter(p=>p.seat!==expectedSeat)){
          assert.equal(player.hand,undefined,
            "opponent and bot hand contents must not leak to "+label);
          assert.equal(player.blindSlots,undefined,
            "opponent blind identities must not leak to "+label);
        }
        const geometry=await page.evaluate(()=>({
          viewport:document.documentElement.clientWidth,
          width:document.documentElement.scrollWidth
        }));
        assert.ok(geometry.width<=geometry.viewport+2,
          seats+"-seat online "+label+" must fit narrow mobile viewport");
      }
      await host.screenshot({
        path:path.resolve(ROOT,"artifacts/next/online-"+seats+"-seat-host.png"),fullPage:true
      });
      await guest.screenshot({
        path:path.resolve(ROOT,"artifacts/next/online-"+seats+"-seat-guest.png"),fullPage:true
      });
      assert.deepEqual(errors,[],"3-/5-seat clients must not throw");
      console.log("PASS Next mixed "+seats+" seats: two mobile humans + "+
        (seats-2)+" authoritative bots, private hands, independent themes");
    }finally{await Promise.all([hostCtx.close(),guestCtx.close()])}
  }
}

async function specialMoveDrillsScenario(browser) {
  const Engine=require("../packages/game-engine");
  const Drills=require("../apps/web/lib/practice-drills.cjs");
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  const page=await context.newPage();
  try {
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Choose my opening cards first"}).click();
    await page.getByRole("button",{name:"Start round"}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.phase==="play");
    const original=await page.evaluate(()=>localStorage.getItem("stack-next-local-save-v1"));
    await page.evaluate(()=>localStorage.setItem("pileheads-local-trophies-v1",JSON.stringify({version:1,enabled:true,earned:[]})));
    const leave=async()=>{await page.locator(".arena-menu summary").click();await page.getByRole("button",{name:"Leave table",exact:true}).click()};
    const open=async()=>{const details=page.locator("#practice-drills");await details.waitFor();if(await details.getAttribute("open")===null)await details.locator("summary").click()};
    const startLesson=async id=>{await open();await page.getByRole("combobox",{name:"Special move drill"}).selectOption(id);await page.getByRole("button",{name:"Practice special move"}).click();await page.locator('.game-table-shell[data-drill="'+id+'"]').waitFor()};
    await leave();
    await startLesson("counter");
    await page.getByRole("heading",{name:"Counter DUMP?",exact:true}).waitFor();
    await page.getByRole("button",{name:"Keep cards",exact:true}).click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("pileheads-academy-v1")||"null")?.completed.includes("counter")??false),false,"passing a counter is not mastery");
    await leave();
    for(const {id} of Drills.DRILLS){
      await startLesson(id);
      const action=id==="snap"?"SNAP":id==="slam"?"SLAM":id==="counter"?/^Return \d+ cards?$/:null;
      if(action){
        const button=page.getByRole("button",{name:action,exact:true});
        await button.waitFor();
        await page.waitForTimeout(900);
        assert.equal(await button.isEnabled(),true,"initial drill action waits for learner");
        await button.click();
        await page.waitForFunction(()=>document.querySelector(".move-story-overlay")!==null);
      }else{
        const fixture=Drills.buildDrill(Engine,id);
        const card=fixture.people[0].hand.find(c=>id==="down-five"?c.kind==="number"&&c.rank===5:c.action===id);
        assert.ok(card,"deterministic lesson includes the required action");
        await page.locator('.player-hand .playing-card[data-card-id="'+card.id+'"] .card-hit').press("Enter");
        await page.getByRole("button",{name:/^Play cards/}).click();
      }
      await page.getByRole("complementary",{name:"Drill mastery"}).waitFor();
      await page.waitForFunction(id=>JSON.parse(localStorage.getItem("pileheads-academy-v1")||"null")?.completed.includes(id),id);
      await leave();
      assert.equal(await page.evaluate(()=>localStorage.getItem("stack-next-local-save-v1")),original,"practice drills never overwrite saved games");
    }
    await open();
    await page.getByText("9 / 9 mastered",{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("pileheads-local-trophies-v1")).earned),[],"Academy drills never award bot-match trophies");
    await page.screenshot({path:path.resolve(ROOT,"artifacts/next/academy-mastered.png"),fullPage:true,animations:"disabled"});
    await page.reload({waitUntil:"domcontentloaded"});
    await open();
    await page.getByText("9 / 9 mastered",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Resume game"}).click();
    assert.equal(await page.locator(".game-table-shell").getAttribute("data-drill"),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem("stack-next-local-save-v1")),original);
    console.log("PASS all nine Academy lessons: engine moves, pass exclusion, mastery persistence and isolated save");
  }finally{await context.close();}
}
async function feedbackSettingsScenario(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await context.addInitScript(()=>{
    window.__stackVibrations=[];
    Object.defineProperty(navigator,"vibrate",{configurable:true,value:pattern=>{
      window.__stackVibrations.push(pattern);return true;
    }});
  });
  const page=await context.newPage();
  try {
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Game settings"}).click();
    const dialog=page.getByRole("dialog",{name:"Game settings"});
    const sound=dialog.getByRole("checkbox",{name:/Sound feedback/});
    const haptics=dialog.getByRole("checkbox",{name:/Haptic feedback/});
    const volume=dialog.getByRole("slider",{name:"Effects volume"});
    assert.equal(await sound.isChecked(),false);
    assert.equal(await haptics.isChecked(),false);
    assert.equal(await volume.isDisabled(),true);
    await sound.check();
    await volume.fill("35");
    await haptics.check();
    await page.waitForFunction(()=>localStorage.getItem("stack-next-sfx-volume-v1")==="35" &&
      localStorage.getItem("stack-next-haptics-v1")==="true");
    await page.reload();
    await page.getByRole("button",{name:"Game settings"}).click();
    assert.equal(await sound.isChecked(),true);
    assert.equal(await volume.inputValue(),"35");
    assert.equal(await haptics.isChecked(),true);
    await sound.uncheck();
    await haptics.uncheck();
    await page.waitForFunction(()=>localStorage.getItem("stack-next-sound-enabled-v1")==="false" &&
      localStorage.getItem("stack-next-haptics-v1")==="false");
    assert.equal(await volume.isDisabled(),true);
    console.log("PASS feedback settings: opt-in, volume, haptics persistence and mute");
  }finally{await context.close();}
}
async function playtestInsightsScenario(browser) {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const page = await context.newPage();
  try {
    await page.goto(WEB + "/play");
    await page.getByRole("button",{name:"Playtest report",exact:true}).click();
    let dialog = page.getByRole("dialog",{name:"Game settings"});
    let optIn = dialog.getByRole("checkbox",{name:/Help improve PILEHEADS/});
    assert.equal(await optIn.isChecked(),false,"playtest observation defaults off");
    assert.equal(await dialog.getByRole("button",{name:"Download playtest report"}).count(),0);
    await dialog.getByText("Device performance diagnostics",{exact:true}).click();
    assert.equal(await dialog.getByRole("button",{name:"Download performance snapshot"}).count(),0);
    await dialog.getByRole("button",{name:"Collect performance snapshot"}).click();
    await dialog.getByText("Local performance snapshot ready.",{exact:true}).waitFor();
    const snapshotDownload=page.waitForEvent("download");
    await dialog.getByRole("button",{name:"Download performance snapshot"}).click();
    const snapshot=await snapshotDownload;
    assert.equal(snapshot.suggestedFilename(),"pileheads-performance.json");
    const diagnostic=JSON.parse(fs.readFileSync(await snapshot.path(),"utf8"));
    assert.equal(diagnostic.schema,"pileheads-device-performance-v1");
    assert.equal(diagnostic.scope,"document-lifetime-observed-entries");
    assert.doesNotMatch(JSON.stringify(diagnostic),/https?:|roomCode|token|interactionId/);
    await dialog.getByRole("button",{name:"Clear snapshot"}).click();
    assert.equal(await dialog.getByRole("button",{name:"Download performance snapshot"}).count(),0);
    await dialog.getByText("Device performance diagnostics",{exact:true}).click();
    await optIn.check();
    await dialog.getByRole("button",{name:"Done"}).click();
    await page.getByRole("button",{name:"Choose my opening cards first"}).click();
    await page.getByRole("button",{name:"Start round"}).click();
    await page.locator('.game-table-shell[data-phase="play"]').waitFor();
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    dialog = page.getByRole("dialog",{name:"Game settings"});
    await dialog.getByText("Local: 0 of 1 started rounds completed. Online: 0 of 0 started rounds completed.").waitFor();
    await dialog.getByLabel("How fun was the game?").selectOption("5");
    await dialog.getByLabel("How clear were the rules?").selectOption("4");
    await dialog.getByLabel("Would you play again?").selectOption("yes");
    const downloading = page.waitForEvent("download");
    await dialog.getByRole("button",{name:"Download playtest report"}).click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(),"pileheads-playtest.json");
    const report = JSON.parse(fs.readFileSync(await download.path(),"utf8"));
    assert.deepEqual(report,{
      schema:"pileheads-voluntary-playtest-v1",scope:"one-browser-page-opt-in-observation",
      local:{started:1,completed:0},online:{started:0,completed:0},truncated:false,
      feedback:{fun:5,clarity:4,wouldReplay:"yes"}
    });
    optIn = dialog.getByRole("checkbox",{name:/Help improve PILEHEADS/});
    await optIn.uncheck();
    await optIn.check();
    await dialog.getByText("Local: 0 of 0 started rounds completed. Online: 0 of 0 started rounds completed.").waitFor();
    assert.equal(await dialog.getByLabel("How fun was the game?").inputValue(),"");
    assert.equal(new URL(page.url()).hash,"#resume-local");
    await page.reload();
    // The active round resumes directly, so reopen Settings from the table menu.
    await page.locator(".game-table-shell").waitFor();
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    assert.equal(await page.getByRole("checkbox",{name:/Help improve PILEHEADS/}).isChecked(),false);
    console.log("PASS voluntary playtest report: opt-in, observed start, ratings, download, clear and reload");
  } finally { await context.close(); }
}

async function consentedFunnelScenario(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage(),posts=[];
  try {
    await page.route("**/api/growth**",async route=>{
      const req=route.request();
      if(req.method()==="POST"){
        posts.push(req.postDataJSON());
        await route.fulfill({status:200,json:{ok:true}});
      }else await route.fulfill({status:200,json:{ok:true,reports:false,waitlist:false,funnel:true,privacyUrl:"https://pileheads.com/privacy",noticeVersion:"test-v1"}});
    });
    await page.goto(WEB+"/?utm_source=instagram&utm_medium=organic_social&utm_campaign=launch&utm_content=PRIVATE");
    const allow=page.getByRole("button",{name:"Allow session measurement"});
    await allow.waitFor();
    assert.equal(posts.length,0,"no analytics POST before explicit consent");
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("pileheads-funnel-consent-v1")),null);
    await allow.click();
    await page.getByText("Session measurement is on.",{exact:true}).waitFor();
    assert.equal(posts.length,1);
    const start=posts[0];
    assert.equal(start.action,"funnel_start");assert.equal(start.entry,"home");
    assert.deepEqual(start.attribution,{source:"instagram",medium:"organic_social",campaign:"launch"});
    assert.ok(!JSON.stringify(start).includes("PRIVATE"));
    await page.getByRole("link",{name:"Play now",exact:true}).click();
    await page.getByRole("heading",{name:"Your move."}).waitFor();
    assert.equal((await readGame(page)).phase,"play","primary CTA starts the measured round");
    for(let i=0;i<80&&!posts.some(p=>p.event==="first_started");i++)await sleep(100);
    assert.deepEqual(posts.filter(p=>p.action==="funnel_event").map(p=>p.event),["play_opened","first_started"]);
    assert.ok(posts.every(p=>p.id===start.id&&p.token===start.token),"session is consistent across navigation");
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    const settings=page.getByRole("dialog",{name:"Game settings"});
    await settings.getByRole("button",{name:"Stop and remove session data"}).click();
    await settings.getByText("Measurement stopped and session removal requested.",{exact:true}).waitFor();
    assert.equal(posts.at(-1).action,"funnel_delete");
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("pileheads-funnel-consent-v1")),null);
    console.log("PASS consented session funnel: explicit consent, safe attribution, navigation, observed game start, removal");
  }finally{await context.close();}
}

async function deckWaitlistScenario(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const page=await context.newPage(),posts=[];
  let status="unavailable",failPost=true,releasePost;
  const responseGate=new Promise(resolve=>{releasePost=resolve});
  try{
    await page.route("**/api/growth**",async route=>{
      const req=route.request();
      if(req.method()==="POST"){
        posts.push(req.postDataJSON());
        if(failPost){await route.fulfill({status:503,json:{ok:false}});return}
        await responseGate;
        await route.fulfill({status:200,json:{ok:true}});
      }else if(status==="unavailable"){
        await route.fulfill({status:503,json:{ok:false}});
      }else{
        await route.fulfill({status:200,json:{ok:true,reports:false,funnel:false,waitlist:status==="enabled",privacyUrl:"https://pileheads.com/privacy",noticeVersion:"test-waitlist-v1"}});
      }
    });
    await page.goto(WEB+"/shop");
    await page.getByText("Could not check deck update availability.",{exact:false}).waitFor();
    const form=page.getByRole("form",{name:"Physical deck updates"});
    assert.equal(await form.count(),0,"unavailable feature cannot expose collection");
    assert.equal(posts.length,0);
    status="enabled";
    await page.getByRole("button",{name:"Try again",exact:true}).click();
    await form.waitFor();
    const email=form.getByRole("textbox",{name:"Email address"});
    const consent=form.getByRole("checkbox",{name:/I agree to receive physical deck updates/});
    const submit=form.getByRole("button",{name:"Notify me"});
    await email.fill("fixture@example.test");
    await submit.click();
    await form.getByRole("alert").getByText("Tick the box to agree",{exact:false}).waitFor();
    assert.equal(posts.length,0,"email alone cannot authorize collection");
    await consent.check();
    await submit.click();
    await form.getByRole("alert").getByText("Could not confirm your request.",{exact:false}).waitFor();
    assert.equal(posts.length,1);
    assert.equal(await email.inputValue(),"fixture@example.test");
    assert.equal(await consent.isChecked(),true);
    failPost=false;
    await submit.click();
    await form.getByRole("button",{name:"Requesting…"}).waitFor();
    assert.equal(await email.isDisabled(),true);
    assert.equal(await consent.isDisabled(),true);
    await form.dispatchEvent("submit",{bubbles:true,cancelable:true});
    releasePost();
    const confirmation=page.getByRole("region",{name:"Deck update request"});
    await confirmation.waitFor();
    assert.equal(posts.length,2,"one failed attempt and one retry, never duplicate a pending request");
    assert.deepEqual(posts[1],{action:"waitlist_request",email:"fixture@example.test",consent:true,noticeVersion:"test-waitlist-v1",source:"shop",channel:"direct",contactWebsite:""});
    const heading=confirmation.getByRole("heading",{name:"Check your inbox."});
    await heading.waitFor();
    await page.waitForFunction(()=>document.activeElement?.textContent==="Check your inbox.");
    await confirmation.getByText("Your subscription is not active until confirmed.",{exact:false}).waitFor();
    await confirmation.getByRole("button",{name:"Use another email address"}).click();
    await form.waitFor();
    await page.waitForFunction(()=>document.activeElement?.getAttribute("type")==="email");
    assert.equal(await email.inputValue(),"");
    assert.equal(await consent.isChecked(),false);
    status="disabled";
    const disabledStatus=page.waitForResponse(response=>new URL(response.url()).pathname==="/api/growth"&&new URL(response.url()).searchParams.get("status")==="1"&&response.request().method()==="GET"&&response.ok());
    await page.reload({waitUntil:"domcontentloaded"});
    const disabledResponse=await disabledStatus;
    assert.equal((await disabledResponse.json()).waitlist,false,"disabled status returned by the mocked endpoint");
    await page.getByRole("heading",{name:"Bring the pile to your table."}).waitFor();
    assert.equal(await form.count(),0,"disabled collection has no form");
    await page.getByText("Deck updates are not open yet",{exact:false}).waitFor();
    assert.equal(posts.length,2,"no collection on reload");
    console.log("PASS deck waitlist: availability, explicit consent, failure/retry, duplicate guard, confirmation and focus");
  }finally{releasePost();await context.close()}
}

async function roundChoreographyScenario(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"no-preference"});
  const page=await context.newPage();
  try {
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Choose my opening cards first"}).click();
    const table=page.locator(".tabletop");
    await table.locator("xpath=self::*[@data-round-cue='deal']").waitFor({timeout:3000});
    assert.ok(await table.locator(".card-art[data-deal-motion]").count()>0,"actual existing artwork moves during a fresh deal");
    assert.equal(await table.locator(".player-hand .playing-card").count(),3,"deal never duplicates own cards");
    // Setup can commit while the cosmetic deal is still active.
    await page.getByRole("button",{name:"Start round"}).click();
    await page.getByRole("heading",{name:"Your move."}).waitFor();
    assert.equal((await readGame(page)).phase,"play");
    assert.equal(await table.locator("[data-deal-motion]").count(),0,"first input settles the decorative deal");
    assert.equal(new URL(page.url()).hash,"#resume-local");
    await page.reload();
    await table.waitFor();
    assert.equal(await table.getAttribute("data-round-cue"),null,"resume is silent");
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Leave table",exact:true}).click();
    await page.getByRole("button",{name:"Choose my opening cards first"}).click();
    await page.getByRole("dialog",{name:"Replace saved game"}).getByRole("button",{name:"Replace saved game"}).click();
    assert.equal(await table.getAttribute("data-round-cue"),null,"OS reduced motion suppresses deal");
    await page.getByRole("button",{name:"Start round"}).click();
    assert.equal(await table.getAttribute("data-round-cue"),null,"OS reduced motion suppresses start");
    console.log("PASS round choreography: fresh deal, immediate start, silent resume, OS reduced motion");
  } finally {await context.close()}
}
async function guidedPracticeScenario(browser) {
  const context=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"
  });
  const page=await context.newPage();
  try {
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Choose my opening cards first"}).click();
    await page.getByRole("complementary",{name:"Learning coach"}).waitFor();
    assert.equal(await page.locator(".opponent-seat").count(),1,"practice uses one opponent");
    await page.getByRole("button",{name:"Start round"}).click();
    await page.getByRole("heading",{name:"Your move."}).waitFor();
    const coaching=await page.getByRole("complementary",{name:"Learning coach"}).innerText();
    assert.match(coaching,/get rid of all your cards/i,"coach opens with the goal of the game");
    assert.match(coaching,/marked ✓/,"coach teaches a real opening move");
    const coach=page.getByRole("complementary",{name:"Learning coach"});
    assert.equal(await coach.getAttribute("data-coach-step"),"first");
    await page.locator(".player-hand .card-hit").first().click();
    assert.match(await coach.getAttribute("data-coach-step"),/^(confirm|burn|dump)$/);
    if(await coach.getAttribute("data-coach-step")==="confirm"){
      assert.match(await coach.innerText(),/Tap Play cards/,"selected-card feedback names the visible action");
      assert.equal(await page.getByRole("button",{name:"Play cards (1)",exact:true}).isVisible(),true);
    }
    await page.getByRole("button",{name:/Clear 1/}).click();
    assert.equal(await coach.getAttribute("data-coach-step"),"first");
    await page.getByRole("button",{name:"Hide tips"}).click();
    assert.equal(await page.getByRole("complementary",{name:"Learning coach"}).count(),0);
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Show tips",exact:true}).click();
    await page.getByRole("complementary",{name:"Learning coach"}).waitFor();
    await page.getByRole("button",{name:"Hide tips"}).click();
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    await page.getByRole("checkbox",{name:/Practice tips/}).check();
    await page.getByRole("button",{name:"Back to table"}).click();
    assert.equal(await coach.getAttribute("data-coach-step"),"first");
    console.log("PASS Next practice: guided first move, one bot, dismissible coaching");
  } finally {await context.close()}
}
async function mixedBotScenarios(browser) {
  const context = await browser.newContext({
    viewport: {width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"
  });
  const page = await context.newPage();
  const errors=[];
  page.on("pageerror", err=>errors.push(err.message));
  try {
    await page.goto(WEB + "/play");
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole("textbox", {name:"Your name"}).fill("Solo with bot");
    if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
    await page.getByRole("combobox", {name:"Humans"}).selectOption("1");
    await page.getByRole("combobox", {name:"Bots"}).selectOption("1");
    await page.getByRole("button", {name:/Create a room/}).click();
    await page.getByRole("button", {name:"I'm ready"}).click();
    await page.getByRole("button", {name:"Start round"}).click();
    await page.getByRole("heading", {name:"Your move."}).waitFor({timeout:13000});
    // The seeded fixture makes the first card playable and SNAP available.
    const first=page.locator(".player-hand .card-hit").first();
    await first.click();
    await page.getByRole("button", {name:/Play cards/}).click();
    await page.waitForFunction(()=>{
      const status=document.querySelector(".game-meta h1")?.textContent||"";
      return status.includes("Bot")||status.includes("Your move.");
    },null,{timeout:11000});
    // Check the authoritative server has taken the bot turn; browser never
    // receives the bot hand, and no client can silently perform a bot move.
    const code=new URL(page.url()).searchParams.get("room");
    await page.waitForFunction(async code=>{
      const token=localStorage.getItem("stack-next-room-"+code);
      const response=await fetch("/api/pilehead",{
        method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({action:"state",code})
      });
      const data=await response.json();
      return data.ok && data.game.moves>=2 && data.game.players[1].hand===undefined;
    },code,{timeout:12000});
    assert.deepEqual(errors,[],"no mixed bot room client exceptions");
    console.log("PASS Next online: authoritative server bot completes turn in mixed human+bot room");
  } finally {await context.close()}
}


/** Actual animated cards, not just event labels, in both client viewports. */
async function dumpSeatTargetScenario(browser) {
 const E=require("../dist/pilehead/engine.js");
 const game=E.create({players:3,seed:20261124});
 E.start(game);
 const zones=[game.stock,game.pile,game.ashes,
   ...game.people.flatMap(p=>[p.hand,p.up,p.down])];
 const source=zones.find(arr=>arr.some(card=>card.action==="dump"));
 assert.ok(source,"DUMP test fixture has an action card");
 const index=source.findIndex(card=>card.action==="dump");
 [source[index],game.people[0].hand[0]]=[game.people[0].hand[0],source[index]];
 game.turn=0;game.limit=null;game.pile.push(game.stock.pop());
 E.invariant(game);
 const context=await browser.newContext({viewport:{width:390,height:844},
   isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 await context.addInitScript(saved=>localStorage.setItem("stack-next-local-save-v1",
   JSON.stringify({version:1,game:saved})),game);
 const page=await context.newPage();
 try{
   await page.goto(WEB+"/play");
   await page.getByRole("button",{name:"Resume game"}).click();
   const dump=page.getByRole("button",{name:/^DUMP:/}).first();
   await dump.click();
   const play=page.getByRole("button",{name:/Play cards/});
   await play.click();
   const heading=page.locator("[data-dump-target-heading]");
   await heading.waitFor();
   await page.getByRole("heading",{name:"Choose a DUMP target.",exact:true}).waitFor();
   assert.equal(await heading.evaluate(el=>document.activeElement===el),true,"target choice receives focus on entry");
   await page.keyboard.press("Escape");
   await play.waitFor();
   assert.equal(await dump.getAttribute("aria-pressed"),"true","Escape cancels target choice without discarding the DUMP selection");
   assert.equal(await play.evaluate(el=>document.activeElement===el),true,"cancel restores focus to the play action");
   assert.equal((await readGame(page)).moves,game.moves,"cancellation never commits a move");
   await play.click();
   await page.getByRole("button",{name:"Cancel",exact:true}).click();
   await play.waitFor();
   assert.equal(await dump.getAttribute("aria-pressed"),"true","visible Cancel behaves identically to Escape");
   assert.equal(await play.evaluate(el=>document.activeElement===el),true);
   await play.click();
   const target=page.getByRole("button",{name:"Send the pile to Bot 2"});
   assert.equal(await target.isVisible(),true,
     "targetable real opponent seat is visible and accessible");
   await target.click();
   await page.waitForFunction(()=>
     JSON.parse(localStorage.getItem("stack-next-local-save-v1"))?.game?.events?.at(-1)?.target===2,
     null,{timeout:6000});
   assert.equal((await readGame(page)).events.at(-1).target,2,
     "clicking a seat sends DUMP to that exact player");
   console.log("PASS Next DUMP: chosen seat matches authoritative recipient");
 }finally{await context.close()}
}

// A raised card (selected, or carrying SNAP/SLAM) must never bury its neighbours.
async function overlappedHandScenario(browser) {
 const E=require("../dist/pilehead/engine.js");
 const game=E.create({players:2,seed:20261228});E.start(game);
 const zones=[game.stock,game.pile,game.ashes,...game.people.flatMap(p=>[p.hand,p.up,p.down])];
 const take=test=>{for(const zone of zones){const i=zone.findIndex(test);if(i>=0)return zone.splice(i,1)[0];}throw Error("missing card");};
 const rank=n=>take(c=>c.kind==="number"&&c.rank===n);
 game.ashes.push(...game.people[0].hand.splice(0));
 // Three 7s on the pile and the fourth, mid-hand, anchors SLAM. The two 9s are a pair.
 const top=[rank(7),rank(7),rank(7)],slam=rank(7),pair=[rank(9),rank(9)];
 const others=[rank(8),rank(10),rank(8),rank(10),rank(8)];
 game.people[0].hand.push(others[0],slam,others[1],others[2],...pair,others[3],others[4]);
 game.ashes.push(...game.stock.splice(0));game.pile.push(...top);
 game.turn=0;game.limit={type:"min",value:7};game.slamOpen=true;E.invariant(game);
 assert.equal(E.slamOptions(game,0).length,1);
 for(const viewport of [{width:360,height:640},{width:390,height:844},{width:1280,height:800}]){
  const context=await browser.newContext({viewport,reducedMotion:"reduce"});
  await context.addInitScript(saved=>localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game:saved})),game);
  const page=await context.newPage();
  try{
   await page.goto(WEB+"/play");
   await page.getByRole("button",{name:"Resume game"}).click();
   const slamButton=page.locator('.player-hand [data-hotkey="slam"]');
   await slamButton.waitFor();
   // Widest run of the card that really receives a tap, and a point inside it.
   const reach=id=>page.locator('.player-hand .playing-card[data-card-id="'+id+'"] .card-hit').evaluate(el=>{
    el.scrollIntoView({block:"center"});
    const r=el.getBoundingClientRect();let best={width:0};
    for(let y=r.top+6;y<r.bottom-4;y+=6){let run=0;
     for(let x=r.left+1;x<r.right;x+=2){run=document.elementFromPoint(x,y)===el?run+2:0;if(run>best.width)best={width:run,x:x-run/2,y};}}
    return best;
   });
   await page.waitForTimeout(200);
   for(const card of game.people[0].hand){const spot=await reach(card.id);
    assert.ok(spot.width>=24,"every hand card stays tappable beside SLAM: "+JSON.stringify({viewport,card,spot}));}
   const first=await reach(pair[0].id);await page.mouse.click(first.x,first.y);
   const second=await reach(pair[1].id);
   assert.ok(second.width>=24,"the matching card beside a selected one stays tappable: "+JSON.stringify({viewport,second}));
   await page.mouse.click(second.x,second.y);
   await page.getByRole("button",{name:"Play cards (2)",exact:true}).waitFor();
   await slamButton.click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")).game.events.at(-1)?.type==="slam");
  }finally{await context.close()}
 }
 console.log("PASS Next hand: selected and SLAM cards never bury their neighbours");
}
async function dumpBoomerangScenario(browser) {
 const E=require("../dist/pilehead/engine.js");
 const g=E.create({players:2,seed:20261124});
 E.autoSetup(g,1);E.start(g);g.turn=0;
 const zones=[g.stock,g.pile,g.ashes,...g.people.flatMap(p=>[p.hand,p.up,p.down])];
 const dumps=zones.flat().filter(c=>c.action==="dump");
 for(let i=0;i<2;i++){
   const source=zones.find(z=>z.some(c=>c.id===dumps[i].id));
   const hand=g.people[i].hand;
   if(source!==hand){
     const at=source.findIndex(c=>c.id===dumps[i].id);
     [source[at],hand[0]]=[hand[0],source[at]];
   }
 }
 for(const rank of [3,4,6,7,9,10]){
   const at=g.stock.findIndex(c=>c.rank===rank);
   assert.ok(at>=0);
   g.pile.push(g.stock.splice(at,1)[0]);
 }
 g.limit={type:"min",value:10};g.slamOpen=false;
 E.invariant(g);
 for(const reduced of [false,true]){
   const capture=!reduced?require("../scripts/social-capture.cjs").recording("boomerang"):null;
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
     reducedMotion:reduced?"reduce":"no-preference",...capture?.options});
   const page=await context.newPage();
   capture?.begin();
   try{
     await page.addInitScript(saved=>{
       localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game:saved.g}));
       localStorage.setItem("stack-motion-level-v1",saved.reduced?"reduced":"full");
     },{g,reduced});
     await page.goto(WEB+"/play");
     await page.getByRole("button",{name:"Resume game"}).click();
     await page.evaluate(()=>{
       window.__dumpBeats=[];
       new MutationObserver(()=>{
         const beat=document.querySelector(".dump-boomerang");
         if(beat&&!window.__dumpBeats.some(sample=>sample.move===beat.dataset.move))
           window.__dumpBeats.push({move:beat.dataset.move,returns:beat.dataset.counter,
             flies:!!beat.querySelector(".dump-flight"),text:beat.querySelector(".dump-receipt")?.textContent,
             description:beat.querySelector(".dump-receipt")?.getAttribute("aria-label")});
       }).observe(document.body,{childList:true,subtree:true});
     });
     await page.getByRole("button",{name:/^DUMP:/}).first().click();
     capture?.mark();
     await page.getByRole("button",{name:/Play cards/}).click();
     await page.waitForFunction(()=>window.__dumpBeats?.length===2,null,{timeout:6500});
     const beats=await page.evaluate(()=>window.__dumpBeats);
     assert.deepEqual(beats.map(b=>b.returns),["false","true"]);
     assert.ok(beats.every(b=>b.flies===!reduced && b.text.includes("+6")));
     assert.match(beats[0].description,/sent 6 pile cards to Bot 1/);
     assert.match(beats[1].description,/returned 6 pile cards to /);
     const state=await readGame(page);
     assert.equal(state.events.find(ev=>ev.type==="counter-dump").takenCount,6);
     await page.locator(".dump-boomerang").waitFor({state:"detached"});
     if(capture)await capture.complete();
   }finally{if(capture)await capture.close(context,page);else await context.close()}
 }
 console.log("PASS Next DUMP boomerang: both directions, physical count, fast bot, reduced motion");
}

async function turnConsequenceScenario(browser) {
 const E=require("../dist/pilehead/engine.js");
 for(const [layout,motion] of [["mobile","no-preference"],["desktop","no-preference"],["mobile","reduce"],["compact","no-preference"]]){
  const mobile=layout!=="desktop";
  const context=await browser.newContext({viewport:layout==="compact"?{width:320,height:720}:mobile?{width:390,height:844}:{width:1280,height:900},
    isMobile:mobile,hasTouch:mobile,reducedMotion:motion});
  const page=await context.newPage();
  try{
   for(const action of ["skip","reset","ghost"]){
    const g=E.create({players:layout==="compact"?5:4,seed:43812});
    for(let i=1;i<g.people.length;i++)E.autoSetup(g,i);
    E.start(g);g.turn=0;
    const hand=g.people[0].hand;
    const zones=[g.stock,g.pile,g.ashes,...g.people.flatMap(p=>[p.hand,p.up,p.down])];
    const transfer=(card,to)=>{
     const source=zones.find(z=>z.some(c=>c.id===card.id));
     if(source!==to)to.push(source.splice(source.findIndex(c=>c.id===card.id),1)[0]);
    };
    const moves=E.effectiveDeck(g).filter(c=>c.action===action).slice(0,action==="skip"?2:1);
    for(const c of moves)transfer(c,hand);
    transfer(E.effectiveDeck(g).find(c=>c.rank===7),g.pile);
    g.limit={type:"min",value:7};E.invariant(g);
    await page.goto(WEB+"/play");
    await page.evaluate(game=>localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game})),g);
    await page.reload();
    await page.getByRole("button",{name:"Resume game"}).click();
    for(const c of moves)await page.locator('.player-hand [data-card-id="'+c.id+'"] .card-hit').click();
    // Read the committed cue before a perfectly valid fast response retires it.
    const committed=page.waitForFunction(kind=>{
     const node=document.querySelector('.move-story-overlay[data-kind="'+kind+'"]');
     if(!node)return false;
     const marker=node.querySelector('.move-rule-marker-accent,.move-skip-seat');
     const state=JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game;
     return {label:node.querySelector(".move-story-caption strong")?.textContent,
      copy:node.querySelector(".move-rule-copy")?.textContent,
      description:node.querySelector(".move-story-caption")?.getAttribute("aria-label"),
      skipped:[...node.querySelectorAll("[data-skipped-seat]")].map(e=>Number(e.dataset.skippedSeat)),
      animation:marker?getComputedStyle(marker).animationName:null,
      marker:!!marker,turn:state?.turn,limit:state?.limit};
    },action,{timeout:3500});
    await page.getByRole("button",{name:/Play cards/}).click();
    const seen=await (await committed).jsonValue();
    if(action==="skip"){
     assert.equal(seen.label,"SKIP ×2");assert.deepEqual(seen.skipped,[1,2]);
     assert.match(seen.description,/skipped Bot 1, Bot 2/);assert.equal(seen.turn,3);
    }else{
     assert.equal(seen.copy,action==="reset"?"Any number now":"Same rule stays");assert.ok(seen.marker);
     assert.deepEqual(seen.limit,action==="reset"?null:{type:"min",value:7});
    }
    const variant=motion==="reduce"?"reduced":layout;
    assert.equal(seen.animation,motion==="reduce"?"none":"move-consequence-settle");
    await page.locator('.move-story-overlay[data-kind="'+action+'"]').evaluate(overlay=>{
     for(const animation of overlay.getAnimations({subtree:true})){
      const timing=animation.effect?.getTiming();
      if(timing&&typeof timing.duration==="number"&&Number.isFinite(timing.duration)){
       animation.pause();animation.currentTime=Number(timing.delay||0)+timing.duration*.55;
      }
     }
    });
    if(action==="skip"){
     const overlap=await page.locator('.move-story-overlay[data-kind="skip"]').evaluate(overlay=>{
      const caption=overlay.querySelector(".move-story-caption").getBoundingClientRect();
      return [...overlay.querySelectorAll(".move-skip-seat small")].some(el=>{
       const chip=el.getBoundingClientRect();
       return chip.left<caption.right&&chip.right>caption.left&&chip.top<caption.bottom&&chip.bottom>caption.top;
      });
     });
     assert.equal(overlap,false,"the skipped seat stickers must not cover the action headline");
    }
    await page.screenshot({path:path.resolve(ROOT,"artifacts/next/consequence-"+action+"-"+variant+".png")});
    // Return to the lobby without touching the actual fixture state.
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Leave table",exact:true}).click();
   }
   console.log("PASS turn consequences:",layout,motion);
  }finally{await context.close();}
 }
}

async function armMotionCapture(page) {
 await page.evaluate(() => {
  window.__stackMotionSamples=[];
  const capture=() => {
   for(const el of document.querySelectorAll(".move-story-overlay")){
    const key=el.dataset.kind+":"+el.dataset.move;
    if(window.__stackMotionSamples.some(x=>x.key===key)) continue;
    const sigil=el.querySelector(".move-story-sigil, .dump-kickoff");
    const caption=el.querySelector(".move-story-caption, .dump-kickoff");
    const transfer=el.querySelector(".move-story-transfer");
    window.__stackMotionSamples.push({
     key,kind:el.dataset.kind,
     animation:sigil?getComputedStyle(sigil).animationName:"",
     caption:caption?.querySelector("strong")?.textContent||caption?.textContent||"",hasTransfer:!!transfer,
     transferAnimation:transfer?getComputedStyle(transfer).animationName:null,
     transferBackCount:transfer?.querySelectorAll(".playing-card.is-back").length||0,
     transferCount:Number(transfer?.dataset.transferCount||0),
     burnFace:el.querySelector(".move-story-burn-face")?.getAttribute("data-face")??null,
     transferLayers:transfer?.querySelectorAll(".move-story-stack-back, .playing-card.is-back").length||0,
     flightCount:el.querySelectorAll(".move-story-flight").length
    });
   }
  };
  new MutationObserver(capture).observe(document.body,{childList:true,subtree:true});
  capture();
 });
}
async function sharedMoveAnimationScenarios(browser) {
 const E=require("../dist/pilehead/engine.js");
 const actions=["burn","dump","under","reset","ghost"];
 for(const [i,action] of actions.entries()){
  if(process.env.STACK_MOTION_ACTION && process.env.STACK_MOTION_ACTION!==action) continue;
  const g=E.create({players:2,seed:20261123+i});
  E.start(g);
  const destination=g.people[0].hand, zones=[g.stock,g.pile,g.ashes,
   ...g.people.flatMap(p=>[p.hand,p.up,p.down])];
  const matches=card=>action==="under"?card.kind==="number"&&card.rank===5:card.action===action;
  const source=zones.find(arr=>arr.some(matches));
  assert.ok(source,"fixture must contain "+action);
  const index=source.findIndex(matches);
  [source[index],destination[0]]=[destination[0],source[index]];
  g.pile.push(g.stock.pop());
  E.invariant(g);
  const capture=action==="dump"?null:require("../scripts/social-capture.cjs").recording(action);
  const context=await browser.newContext({
   viewport:{width:390,height:844},isMobile:true,hasTouch:true,
   reducedMotion:"no-preference",...capture?.options
  });
  await context.addInitScript(game=>{
   localStorage.setItem("stack-next-local-save-v1",JSON.stringify({version:1,game}));
  },g);
  const page=await context.newPage();
  capture?.begin();
  try{
   await page.goto(WEB+"/play");
   await page.bringToFront();
   await page.getByRole("button",{name:"Resume game"}).click();
   await page.getByRole("button",{name:action==="under"?/^5 DOWN:/:new RegExp("^"+action.toUpperCase()+":")}).first().click();
   // Observe before committing. The semantic cue is intentionally short and
   // must never be extended just to satisfy a slower headless test runner.
   const theater=page.locator('.move-story-overlay[data-kind="'+action+'"]');
   await armMotionCapture(page);
   const observed=page.waitForFunction(kind =>
     window.__stackMotionSamples?.some(scene => scene.kind === kind),
     action,{timeout:6000});
   capture?.mark();
   await page.getByRole("button",{name:/Play cards/}).click();
   await observed.catch(async error => {
     const diagnostic = await page.evaluate(() => {
       const saved = JSON.parse(localStorage.getItem("stack-next-local-save-v1") || "null")?.game;
       return {
         visibility: document.visibilityState,
         savedPhase: saved?.phase, savedMove: saved?.moves,
         savedLastEvent: saved?.events?.at(-1),
         visibleMove: document.querySelector(".game-meta h1")?.textContent,
         captured: window.__stackMotionSamples,
         scenes: [...document.querySelectorAll(".move-story-overlay")]
           .map(el => ({kind:el.getAttribute("data-kind"),move:el.getAttribute("data-move")})),
         pile: document.querySelectorAll(".pile-slot.played .pile-layer").length
       };
     });
     console.error("Motion test diagnostic", action, JSON.stringify(diagnostic));
     throw error;
   });
   await page.waitForFunction(kind =>
     window.__stackMotionSamples?.some(scene => scene.kind === kind),
     action,{timeout:6000});
   const measured=await page.evaluate(kind =>
     window.__stackMotionSamples.find(scene => scene.kind === kind),action);
   assert.equal(measured.flightCount,0,
     "the committed action card is already on the table");
   await page.screenshot({path:path.resolve(ROOT,"artifacts/next/motion-"+action+"-390.png"),fullPage:true});
   assert.match(measured.animation,action==="dump"?/^dump-kickoff$/:/stack-stable-(sigil|ghost|reset)/,
     "effect markers should be short and bound to the real table");
   assert.match(measured.caption,action==="under"?/^1–5$/:new RegExp(action.toUpperCase(),"i"));
   assert.ok(measured.caption.length<=6,"effect cue contains no instructional prose");
   if(["burn","dump"].includes(action)){
     assert.ok(measured.hasTransfer,action+" should move the public pile");
     assert.equal(measured.transferBackCount,1,
       "public transfer is an opaque silhouette, not a duplicated played card");
     assert.match(measured.transferAnimation,action==="dump"?/^dump-boomerang-flight$/:/stack-stable-transfer/);
     assert.ok(measured.transferCount>0,"committed transfer has a positive actual count");
     assert.equal(measured.transferLayers,Math.min(3,measured.transferCount),"transfer uses only as many physical layers as the authoritative count allows");
   }else assert.equal(measured.hasTransfer,false,
     "rule-only effects never invent a pile transfer");
   if(action==="under"){
     // The next bot reacts before the old 2.1-second animation would finish.
     // Never leave 5 DOWN animating after the next committed move.
     await page.waitForFunction(()=>
       JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.moves>=2,
       null,{timeout:12000});
     assert.equal(await page.locator('.move-story-overlay[data-move="1"]').count(),0,
       "a newer authoritative bot move must immediately retire the old effect");
     console.log("PASS Next motion concurrency: bot move cancels outdated 5 DOWN animation");
   }
   console.log("PASS Next motion: "+action.toUpperCase()+" visible card movement and effect");
    if(capture)await capture.complete();
  }finally{if(capture)await capture.close(context,page);else await context.close()}
 }
 if(process.env.STACK_MOTION_ACTION && process.env.STACK_MOTION_ACTION!=="normal") return;
 // Ordinary plays should update the actual pile without visual replay.
 const normal=E.create({players:2,seed:20261188});
 E.start(normal);
 const hand=normal.people[0].hand;
 const zonesQuiet=[normal.stock,normal.ashes,...normal.people.flatMap(p=>[p.hand,p.up,p.down])];
 if(!hand.some(card=>card.kind==="number" && card.rank<10 && card.rank!==5)){
  const found=zonesQuiet.find(arr=>arr.some(card=>card.kind==="number" && card.rank<10 && card.rank!==5));
  const index=found.findIndex(card=>card.kind==="number" && card.rank<10 && card.rank!==5);
  [found[index],hand[0]]=[hand[0],found[index]];
 }
 normal.limit=null;normal.turn=0;
 E.invariant(normal);
 const quiet=await browser.newContext({viewport:{width:390,height:844},
   isMobile:true,hasTouch:true,reducedMotion:"no-preference"});
 await quiet.addInitScript(game=>localStorage.setItem("stack-next-local-save-v1",
   JSON.stringify({version:1,game})),normal);
 const quietPage=await quiet.newPage();
 try{
  await quietPage.goto(WEB+"/play");
  await quietPage.getByRole("button",{name:"Resume game"}).click();
  const playedCard=hand.find(card=>card.kind==="number"&&card.rank<10&&card.rank!==5);
  const rank=playedCard.rank;
  await quietPage.getByRole("button",{name:"Number "+rank,exact:true}).first().click();
  await quietPage.getByRole("button",{name:/Play cards/}).click();
  await quietPage.waitForFunction(()=>
    JSON.parse(localStorage.getItem("stack-next-local-save-v1"))?.game?.moves>=1);
  assert.equal(await quietPage.locator(".move-story-overlay").count(),0,
    "ordinary play should have no ghost scene");
  const committedCard=quietPage.locator('.pile-slot.played .pile-layer [data-card-id="'+playedCard.id+'"]');
  assert.equal(await committedCard.count(),1,
    "our committed card appears exactly once, even if the bot played afterward");
  assert.equal(await quietPage.locator(".event-banner").count(),0);
  assert.equal(await committedCard.getAttribute("data-arrival-motion"), "1",
    "the actual committed card animates from its old position, not a duplicate overlay");
  // Refill must move only the newly drawn *real* hand card. Existing hand
  // positions must remain stable while the refill is in flight.
  await quietPage.locator('.player-hand [data-draw-motion="1"]').first().waitFor({timeout:2500});
  const movingExisting=await quietPage.locator(".player-hand .playing-card").evaluateAll(nodes =>
    nodes.filter(node=>!node.hasAttribute("data-draw-motion")).some(node=>
      node.getAnimations().some(animation=>animation.effect?.getKeyframes().some(frame=>
        frame.transform!==undefined))));
  assert.equal(movingExisting,false,"existing hand cards never spring/shake during refill");
  await quietPage.emulateMedia({reducedMotion:"reduce"});
  await quietPage.waitForFunction(()=>[...document.querySelectorAll("[data-arrival-motion],[data-draw-motion]")].every(node=>
    !node.getAnimations().some(animation=>animation.effect?.getKeyframes().some(frame=>frame.transform!==undefined))));
  console.log("PASS Next stable normal play: one card, zero ghost flights, dynamic reduced motion");
 }finally{await quiet.close()}
 // Force an illegal blind card without leaking its identity before the flip.
 const fail=E.create({players:2,seed:33497});
 E.start(fail);
 const down=fail.people[0].down;
 fail.ashes.push(...fail.stock.splice(0),...fail.people[0].hand.splice(0),
  ...fail.people[0].up.splice(0),...down.splice(1));
 if(!(down[0].kind==="number"&&down[0].rank<10)){
  const zones=[fail.ashes,fail.pile,...fail.people.flatMap(p=>[p.hand,p.up,p.down])];
  const source=zones.find(arr=>arr.some(c=>c.kind==="number"&&c.rank===1));
  const index=source.findIndex(c=>c.kind==="number"&&c.rank===1);
  [source[index],down[0]]=[down[0],source[index]];
 }
 fail.limit={type:"min",value:10};
 fail.pile.push(fail.ashes.pop());
 E.invariant(fail);
 const blindCtx=await browser.newContext({viewport:{width:390,height:844},
  reducedMotion:"no-preference",isMobile:true,hasTouch:true});
 await blindCtx.addInitScript(game=>localStorage.setItem("stack-next-local-save-v1",
  JSON.stringify({version:1,game})),fail);
 const blindPage=await blindCtx.newPage();
 try{
  await blindPage.goto(WEB+"/play");
  await blindPage.getByRole("button",{name:"Resume game"}).click();
  await blindPage.getByRole("button",{name:"Flip face-down card 1 of 1",exact:true}).click();
  const scene=blindPage.locator('.move-story-overlay[data-kind="reject"]');
  await scene.waitFor({timeout:6000});
  assert.equal(await scene.locator(".move-story-flight").count(),0);
  assert.equal(await scene.locator(".move-story-flip .playing-card:not(.is-back)").count(),1,
    "the real face is publicly revealed once on the central pile");
    const late=await scene.locator(".move-story-transfer").evaluate(el=>
   getComputedStyle(el).animationDelay);
  assert.equal(late,"0.79s","the red rejection comes before pile collection");
  await blindPage.screenshot({
    path:path.resolve(ROOT,"artifacts/next/motion-blind-reject-390.png"),fullPage:true
  });
  console.log("PASS Next blind flip: revealed face, red rejection, then pile pickup");
 }finally{await blindCtx.close()}
 // System reduced motion still communicates what happened, without flying cards.
 const g=E.create({players:2,seed:28111});
 E.start(g);
 const zones=[g.stock,...g.people.flatMap(p=>[p.hand,p.up,p.down])];
 const z=zones.find(list=>list.some(c=>c.action==="burn"));
 const j=z.findIndex(c=>c.action==="burn");
 [z[j],g.people[0].hand[0]]=[g.people[0].hand[0],z[j]];
 const c=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
 await c.addInitScript(game=>localStorage.setItem("stack-next-local-save-v1",
  JSON.stringify({version:1,game})),g);
 const page=await c.newPage();
 try{
  await page.goto(WEB+"/play");
  await page.getByRole("button",{name:"Resume game"}).click();
  // The official deck has four BURN cards; this fixture needs one legal hand card.
  const burn=page.locator(".player-hand").getByRole("button",{name:/^BURN:/}).first();
  await burn.click();
  assert.equal(await burn.getAttribute("aria-pressed"),"true","select one physical BURN card");
  await page.getByRole("button",{name:/Play cards/}).click();
  const theater=page.locator('.move-story-overlay[data-kind="burn"]');
  await theater.waitFor({timeout:7000});
  assert.equal(await theater.getAttribute("data-burn-face"),"true","the committed public BURN card is shown before the ashes transfer");
  assert.equal(await theater.locator(".move-story-burn-face").count(),1);
  assert.equal(await theater.locator(".move-story-burn-face").getAttribute("data-face"),"burn");
  const style=await theater.evaluate(el=>({
   caption:getComputedStyle(el.querySelector(".move-story-caption")).opacity,
   flying:getComputedStyle(el.querySelector(".move-story-transfer")).display
  }));
  assert.equal(style.flying,"none");
  assert.equal(style.caption,"1","reduced-motion users still see a readable action");
  assert.equal(await theater.getAttribute("data-motion"),"balanced");
  console.log("PASS Next reduced motion: public action stays readable without animated flights");
  await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByRole("combobox",{name:"Motion and effects"}).selectOption("reduced");
  assert.equal(await page.evaluate(() => localStorage.getItem("stack-motion-level-v1")),"reduced");
  await page.getByRole("button",{name:"Back to table"}).click();
 }finally{await c.close()}
}

async function abandonedRoomScenario(browser) {
  // A slow move from an abandoned room must never resurrect its table after
  // the user moves on to a new offline game. No server-side move is retried.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce"
  });
  const page = await context.newPage();
  let releaseMove;
  const releaseGate = new Promise(resolve => { releaseMove = resolve; });
  let notifyHeld;
  const moveHeld = new Promise(resolve => { notifyHeld = resolve; });
  try {
    await page.goto(WEB + "/play");
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole("textbox", { name: "Your name" }).fill("Network race");
    if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
    await page.getByRole("combobox", { name: "Humans" }).selectOption("1");
    await page.getByRole("combobox", { name: "Bots" }).selectOption("1");
    await page.getByRole("button", { name: /Create a room/ }).click();
    await page.getByRole("button", { name: "I'm ready" }).click();
    await page.getByRole("button", { name: "Start round" }).click();
    await page.getByRole("heading", { name: "Your move." }).waitFor({ timeout: 14000 });
    await page.route(API + "/api/pilehead", async route => {
      if (route.request().method() === "POST") {
        let body;
        try { body = route.request().postDataJSON(); } catch { body = null; }
        if (body?.action === "move") {
          notifyHeld();
          await releaseGate;
        }
      }
      await route.continue();
    });
    await page.locator(".player-hand .card-hit").first().click();
    await page.getByRole("button", { name: /Play cards/ }).click();
    await moveHeld;
    const locked=page.locator(".player-hand .card-hit").first();
    await page.waitForFunction(()=>document.querySelector(".player-hand .card-hit")?.getAttribute("aria-disabled")==="true");
    await locked.focus();
    await locked.press("Enter");
    assert.equal(await locked.getAttribute("aria-pressed"),"false","pending move must not start a second selection");
    assert.equal(await page.locator(".drag-ghost").count(),0);
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Leave table",exact:true}).click();
    // Returning from an online table preserves Friends mode. Explicitly
    // switch to Solo, just as a player would, before starting a bot game.
    await page.locator('.lobby-mode-switch [data-mode="solo"]').click();
    await page.getByRole("button", { name: "Choose my opening cards first" }).click();
    await page.getByRole("heading", { name: "Choose your opening cards" }).waitFor();
    releaseMove();
    await page.waitForTimeout(650);
    assert.equal(await page.locator(".room-code").count(), 0,
      "late online response must not resurrect abandoned room");
    await page.getByRole("button", { name: "Start round" }).click();
    await page.getByRole("heading", { name: "Your move." }).waitFor();
    console.log("PASS Next recovery: late online request cannot overwrite a new local session");
  } finally {
    releaseMove();
    await context.close();
  }
}


/**
 * Real React-browser parity: a bot can interrupt on a human turn, and
 * SNAP that completes a four-card run must communicate the resulting BURN.
 * Inject full valid engine states via localStorage, not synthetic UI events.
 */

/** How a round feels: decisions stay on screen, a double tap plays, sound is
 * one tap away and really starts a decoded cue. */
async function tableFeelScenario(browser) {
  const E=require("../dist/pilehead/engine.js");
  const deal=(players,hands,pileRank)=>{
    const g=E.create({players,seed:20261227});
    for(let seat=0;seat<players;seat++)E.autoSetup(g,seat);
    g.starterSeat=0;E.start(g);
    const pool=[...g.stock,...g.pile,...g.people.flatMap(p=>[...p.hand,...p.up,...p.down])];
    const take=face=>pool.splice(pool.findIndex(c=>typeof face==="number"?c.rank===face:c.action===face),1)[0];
    g.people.forEach((p,seat)=>{p.hand=hands[seat].map(take);p.up=[take(1)];p.down=[take(10)];});
    g.pile=[take(pileRank)];g.stock=[];g.ashes=pool;g.turn=0;g.limit={type:"min",value:pileRank};
    g.events=[];g.followUp=null;E.invariant(g);return g;
  };
  const open=async(game,options={})=>{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...options});
    await context.addInitScript(saved=>{
      localStorage.setItem("stack-next-local-save-v1",saved);
      window.__cues=0;
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){window.__cues++;return start.apply(this,args);};
    },JSON.stringify({version:1,game}));
    const page=await context.newPage();
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Resume game"}).click();
    await page.locator(".player-hand .card-hit").first().waitFor();
    return {context,page};
  };
  const dump=await open(deal(4,[["dump",6,8],[3,4],[3,4],[2,2]],5));
  try{
    const {page}=dump;
    const tableTop=()=>page.locator(".tabletop").evaluate(el=>({top:el.getBoundingClientRect().top,height:el.offsetHeight}));
    const before=await tableTop();
    await page.locator('.player-hand [data-card-face="a:dump"] .card-hit').click();
    await page.getByRole("button",{name:/Play cards/}).click();
    const sheet=page.locator(".decision-sheet");
    await sheet.waitFor();await page.waitForTimeout(350);
    assert.deepEqual(await tableTop(),before,"a DUMP choice does not move or resize the table");
    for(const button of await sheet.getByRole("button").all()){
      const box=await button.boundingBox();
      assert.ok(box&&box.y>=0&&box.y+box.height<=844&&box.height>=40,"every DUMP choice is on screen: "+JSON.stringify(box));
    }
    await sheet.getByRole("button",{name:"Cancel"}).click();
    assert.equal(await sheet.count(),0);
  }finally{await dump.context.close();}
  const tap=await open(deal(2,[[7,8,9],[3,4]],5));
  try{
    const {page}=tap;
    const sound=page.getByRole("button",{name:"Sound",exact:true});
    assert.equal(await sound.getAttribute("aria-pressed"),"false","sound waits for the player");
    await sound.click();
    assert.equal(await sound.getAttribute("aria-pressed"),"true");
    await page.waitForFunction(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/sound-v2/play.mp3")&&e.responseEnd>0));
    await page.waitForTimeout(300);
    const cues=await page.evaluate(()=>window.__cues);
    await page.locator('.player-hand [data-card-face="n:7"] .card-hit').dblclick();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")).game.events.some(e=>e.seat===0&&e.rank===7));
    await page.waitForFunction(count=>window.__cues>count,cues);
    // The table address resumes the round by itself.
    await page.reload();
    await sound.waitFor();
    await page.waitForFunction(()=>document.querySelector(".sound-toggle")?.getAttribute("aria-pressed")==="true");
    assert.equal(await sound.getAttribute("aria-pressed"),"true","the sound choice is remembered");
  }finally{await tap.context.close();}
  console.log("PASS table feel: on-screen DUMP choice, steady table, double-tap play, one-tap sound");
}

async function finalCardPresentationScenario(browser) {
  const E=require("../dist/pilehead/engine.js");
  const game=E.create({players:2,seed:2026120307,ruleSet:"under-five"});
  E.autoSetup(game,1);E.start(game);
  const player=game.people[0];
  const card=player.hand.find(c=>c.kind==="number"&&c.rank!==5)||player.up.find(c=>c.kind==="number"&&c.rank!==5)||player.down.find(c=>c.kind==="number"&&c.rank!==5);
  assert.ok(card,"fixture contains a normal last card");
  const remaining=[...player.hand,...player.up,...player.down].filter(c=>c.id!==card.id);
  player.hand=[card];player.up=[];player.down=[];
  game.ashes.push(...remaining,...game.stock.splice(0),...game.pile.splice(0));
  game.turn=0;game.limit=null;game.followUp=null;
  E.invariant(game);
  for(const reducedMotion of ["no-preference","reduce"]){
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion});
    try{
      await context.addInitScript(saved=>localStorage.setItem("stack-next-local-save-v1",saved),JSON.stringify({version:1,game}));
      const page=await context.newPage();
      await page.goto(WEB+"/play");
      await page.getByRole("button",{name:"Resume game"}).click();
      await page.locator(".player-hand .card-hit").click();
      await page.evaluate(()=>{
        window.__finishPresentation=[];
        const observer=new MutationObserver(()=>{
          const shell=document.querySelector(".game-table-shell");
          // The final beat keeps the live table skin until the results appear.
          const beat=shell?.getAttribute("data-finish-beat")==="true";
          if(shell?.getAttribute("data-phase")!=="over"&&!beat)return;
          const result=!!shell.querySelector(".results-overlay");
          const pile=shell.querySelector(".pile-layer[data-pile-top] .playing-card");
          window.__finishPresentation.push({beat,result,face:pile?.getAttribute("data-card-face")});
          if(result)observer.disconnect();
        });
        observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-phase","data-finish-beat"]});
      });
      await page.getByRole("button",{name:/Play cards/}).click();
      await page.getByRole("region",{name:"Round results"}).waitFor();
      const frames=await page.evaluate(()=>window.__finishPresentation);
      assert.equal((await readGame(page)).phase,"over","the real engine commits the final move");
      if(reducedMotion==="reduce")assert.ok(frames.every(f=>!f.beat),"reduced motion does not delay results");
      else assert.ok(frames.some(f=>f.beat&&!f.result&&f.face==="n:"+card.rank),"final public card remains visible before results");
      assert.ok(frames.some(f=>f.result),"result appears after the committed move");
      console.log("PASS final card presentation: "+reducedMotion);
    }finally{await context.close()}
  }
}

async function localStarterAndRematchScenario(browser) {
  const E=require("../dist/pilehead/engine.js");
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  try {
    await page.addInitScript(()=>{Math.random=()=>0.65});
    await page.goto(WEB+"/play");
    await startUncoachedTable(page,4);
    await page.waitForFunction(()=>
      JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.phase==="setup",
      null,{timeout:5000});
    const first=await readGame(page);
    assert.equal(first.starterSeat,2,"regular 4-player games draw a nonzero starter");
    assert.equal(first.starterReason,"draw");
  }finally{await context.close()}
  const finished=E.create({players:3,seed:2026112377});
  E.start(finished);
  for(const seat of [2,0]){
    const player=finished.people[seat];
    finished.ashes.push(...player.hand.splice(0),...player.up.splice(0),...player.down.splice(0));
    player.out=true;
  }
  finished.finishedOrder=[2,0];finished.phase="over";finished.loser=1;finished.turn=1;
  E.invariant(finished);
  const replayCtx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const replay=await replayCtx.newPage();
  await replay.addInitScript(serialized=>{
    localStorage.setItem("stack-next-local-save-v1",serialized);
  },JSON.stringify({version:1,game:finished}));
  await replay.addInitScript(()=>{
    Object.defineProperty(navigator,"share",{configurable:true,value:async payload=>{window.__resultShare=payload;}});
  });
  try {
    await replay.goto(WEB+"/play");
    assert.equal(await replay.getByRole("button",{name:"Resume game"}).count(),0,"finished round is not offered as active save");
    // A hash-only change stays in the same document; the resume link is read on load.
    await replay.goto(WEB+"/play#resume-local");
    await replay.reload();
    await replay.locator(".results-overlay").waitFor();
    assert.equal(await replay.locator(".results-overlay").getAttribute("data-outcome"),"escaped");
    assert.equal(await replay.locator(".results-standings li[data-self=\"true\"]").count(),1);
    const resultLayout=await replay.locator(".results-overlay").evaluate(el=>{
      const bounds=node=>{const r=node.getBoundingClientRect(),s=getComputedStyle(node);return {x:r.x,y:r.y,width:r.width,height:r.height,position:s.position,overflow:s.overflow,scrollHeight:node.scrollHeight,clientHeight:node.clientHeight}};
      const button=Array.from(el.querySelectorAll("button")).find(b=>b.textContent==="Share result");
      return {result:bounds(el),table:bounds(el.closest(".tabletop")),button:button?bounds(button):null,page:bounds(document.documentElement),viewport:{w:innerWidth,h:innerHeight}};
    });
    console.log("Result flow geometry",JSON.stringify(resultLayout));
    assert.equal(resultLayout.result.position,"static","result panel belongs to normal document flow");
    assert.ok(resultLayout.result.x>=-1&&resultLayout.result.x+resultLayout.result.width<=resultLayout.viewport.w+2,"result panel is horizontally reachable: "+JSON.stringify(resultLayout));
    assert.ok(resultLayout.result.scrollHeight-resultLayout.result.clientHeight<=2,"no hidden result content");
    await replay.getByRole("button",{name:"Share result",exact:true}).click();
    const shared = await replay.evaluate(()=>window.__resultShare);
    assert.deepEqual(shared,{title:"PILEHEADS",text:"I ESCAPED · THE PILE! Think you can beat me? Good friends. Bad moves. Play PILEHEADS.",url:"https://pileheads.com/play?utm_source=player_share&utm_medium=referral&utm_campaign=round_result"});
    await replay.evaluate(()=>{
      Object.defineProperty(navigator,"share",{configurable:true,value:undefined});
      Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.__copiedResult=text;}}});
    });
    await replay.getByRole("button",{name:"Share result",exact:true}).click();
    await replay.getByText("Result copied.",{exact:true}).waitFor();
    assert.equal(await replay.evaluate(()=>window.__copiedResult),shared.text+"\n"+shared.url);
    const saving=replay.waitForEvent("download");
    await replay.getByRole("button",{name:"Save result card",exact:true}).click();
    const savedCard=await saving;
    assert.equal(savedCard.suggestedFilename(),"pileheads-round-result.png");
    const png=fs.readFileSync(await savedCard.path());
    assert.equal(png.toString("ascii",1,4),"PNG");
    assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1350);
    fs.writeFileSync(path.resolve(ROOT,"artifacts/next/result-card.png"),png);
    await replay.getByRole("button",{name:"Play another round"}).click();
    assert.equal(await replay.getByRole("dialog",{name:"Confirm next round"}).count(),0,"finished local rounds replay in one tap");
    await replay.waitForFunction(()=>{
      const saved=JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null");
      return saved?.game?.phase==="setup"&&saved.game.starterReason==="winner";
    },null,{timeout:5000});
    const next=await readGame(replay);
    assert.equal(next.starterSeat,2,"first player out wins the next round's opener");
    assert.equal(next.people.length,3,"a local rematch must preserve the original seat count");
    assert.equal(next.starterReason,"winner");
    console.log("PASS React parity: randomized opener and winner-first local rematch");
  }finally{await replayCtx.close()}
}

async function localInterruptParityScenarios(browser) {
  const E=require("../dist/pilehead/engine.js");
  const rankCards=rank=>E.deck().filter(c=>c.kind==="number"&&c.rank===rank);
  const transfer=(g,id,to)=>{
    const zones=[g.stock,g.pile,g.ashes,...g.people.flatMap(p=>[p.hand,p.up,p.down])];
    const from=zones.find(zone=>zone.some(c=>c.id===id));
    assert.ok(from,"card must exist: "+id);
    if(from===to)return;
    to.push(from.splice(from.findIndex(c=>c.id===id),1)[0]);
  };
  const open=seed=>{
    const g=E.create({players:2,seed});
    E.autoSetup(g,1);E.start(g);g.turn=0;
    return g;
  };
  async function runSaved(game,exercise) {
    E.invariant(game);
    const context=await browser.newContext({viewport:{width:390,height:844},
      isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    const page=await context.newPage();
    await page.addInitScript(serialized=>{
      localStorage.setItem("stack-next-local-save-v1",serialized);
    },JSON.stringify({version:1,game}));
    try{
      await page.goto(WEB+"/play");
      await page.getByRole("button",{name:"Resume game"}).click();
      await exercise(page);
    }finally{await context.close()}
  }
  const underFive=open(43749);
  transfer(underFive,rankCards(5)[0].id,underFive.pile);
  const opponentFive=rankCards(5)[1];
  transfer(underFive,opponentFive.id,underFive.people[1].up);
  // Preserve the usual three face-up slots in the opponent's public zone.
  if(underFive.people[1].up.length>3)transfer(underFive,underFive.people[1].up.find(c=>c.id!==opponentFive.id).id,underFive.stock);
  underFive.limit={type:"under"};
  await runSaved(underFive,async page=>{
    const marker=page.locator(".pile-rule-marker");
    assert.equal((await marker.textContent()).trim(),"1–5");
    assert.match(await page.locator(".tabletop-announcement").textContent(),/Next number: 1–5/,
      "the live turn announcement must agree with the official 5 DOWN rule and visible badge");
    const mini=page.locator('.opponent-up .mini-face[data-card-id="'+opponentFive.id+'"]');
    assert.match(await mini.evaluate(el=>getComputedStyle(el).backgroundImage),/pileheads-under-five\.webp/,"opponent miniature uses the approved official 5 DOWN face");
    assert.equal(await mini.getAttribute("aria-label"),"5 DOWN: next number must be 1–5");
    await page.getByRole("button",{name:"Bot 1 face-up cards"}).click();
    const inspector=page.getByRole("dialog",{name:"Bot 1 face-up cards"});
    await inspector.locator(".opponent-inspect-grid").getByText("5 DOWN",{exact:true}).first().waitFor({timeout:3000});
    await page.screenshot({path:path.resolve(ROOT,"artifacts/next/table-inspector.png"),animations:"disabled"});
    assert.equal(await inspector.getByRole("img",{name:"5 DOWN: next number must be 1–5"}).count()>=1,true,"public inspector provides an accessible card identity");
    await inspector.getByRole("button",{name:"Close"}).click();
    await page.getByRole("button",{name:"Inspect pile"}).click();
    const pile=page.getByRole("dialog",{name:"All played pile cards"});
    assert.equal(await pile.locator(".react-pile-item").first().locator(".pile-top-label").textContent(),"Top card");
    await page.screenshot({path:path.resolve(ROOT,"artifacts/next/table-history.png"),animations:"disabled"});
    assert.equal(await pile.getByRole("img",{name:"5 DOWN: next number must be 1–5"}).count(),1,"pile inspection exposes the real public card name");
    await pile.getByRole("button",{name:"Close"}).click();
  });
  const limited=open(2026112300);
  const high=rankCards(10)[0], low=rankCards(2)[0];
  transfer(limited,high.id,limited.pile);
  transfer(limited,low.id,limited.people[0].hand);
  limited.limit={type:"min",value:10};
  assert.ok(!E.options(limited,0).some(m=>m.type==="play"&&m.ids?.includes(low.id)),
    "fixture contains a truly blocked card");
  await runSaved(limited,async page=>{
    const blocked=page.locator('.player-hand .playing-card[data-card-id="'+low.id+'"]');
    assert.equal(await blocked.getAttribute("data-availability"),"blocked");
    assert.match(await blocked.locator(".card-hit").getAttribute("aria-description"),/Not currently/);
    await blocked.locator(".card-hit").click();
    assert.equal(await page.getByRole("button",{name:/Play cards/}).count(),0,
      "a blocked selection never becomes a legal committed move");
    assert.equal((await readGame(page)).moves,limited.moves);
    const status=page.locator(".event-status-strip");
    assert.ok((await status.textContent()).includes("2 is too low · Play 10+"),"normal gameplay explains a blocked selection without requiring coaching");
    await page.getByRole("button",{name:"Clear 1"}).click();
    assert.doesNotMatch(await status.textContent(),/too low/,"clearing selection restores normal table status");
  });
  const slam=open(2026112301);
  for(const card of rankCards(7))transfer(slam,card.id,slam.people[1].hand);
  const filler=slam.stock.find(c=>c.kind==="number"&&c.rank!==7);
  assert.ok(filler);
  transfer(slam,filler.id,slam.pile);
  slam.slamOpen=false;slam.turn=0;
  assert.ok(E.slamOptions(slam,1).length,"bot has an off-turn four-of-kind");
  await runSaved(slam,async page=>{
    await page.waitForFunction(()=>
      JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")
        ?.game?.events?.some(e=>e.type==="slam"&&e.seat===1),
      null,{timeout:5500});
    const committed=await readGame(page);
    assert.ok(committed.ashes.length>0,"off-turn bot SLAM burns the pile");
  });
  const snap=open(2026112302);
  const cards=rankCards(6);
  for(const card of cards.slice(0,3))transfer(snap,card.id,snap.pile);
  transfer(snap,cards[3].id,snap.people[0].hand);
  snap.turn=1;snap.slamOpen=true;
  snap.followUp={seat:0,rank:6,ids:[cards[3].id]};
  assert.equal(E.followUpOptions(snap,0).length,1);
  await runSaved(snap,async page=>{
    const hint=page.locator('.player-hand .playing-card[data-card-id="'+cards[3].id+'"]');
    assert.match(await hint.getAttribute("data-availability"),/^snap(?:-slam)?$/);
    const snapAction=page.getByRole("button",{name:"SNAP",exact:true});
    assert.equal(await page.locator(".control-panel [data-hotkey='snap']").count(),0);
    assert.equal(await hint.locator(".card-special-action[data-hotkey='snap']").count(),1,"SNAP is attached to the actual drawn card");
    await snapAction.click();
    const theater=page.locator('.move-story-overlay[data-kind="burn"]');
    await theater.waitFor({timeout:3000});
    assert.match(await theater.innerText(),/SNAP \+ BURN/);
    assert.equal(await theater.locator(".move-story-burn-face").getAttribute("data-face"),"6","SNAP shows the actual publicly committed six before the pile burns");
    await page.screenshot({
      path:path.resolve(ROOT,"artifacts/next/motion-snap-burn-390.png"),fullPage:true
    });
    const committed=await readGame(page);
    assert.equal(committed.events.at(-1).burned,true);
    assert.equal(committed.pile.length,0,"four-number SNAP must clear pile");
  });
  const duel=E.create({seed:2026112303,players:2,endgameRule:"final-duel"});
  E.autoSetup(duel,1);E.start(duel);
  duel.ashes.push(...duel.stock.splice(0));
  duel.pile.push(...duel.people[1].hand.splice(0,2));
  duel.turn=0;
  await runSaved(duel,async page=>{
    await page.getByRole("button",{name:"Take pile"}).click();
    await page.locator('.move-story-erosion[data-kind="erosion"]').waitFor({state:"attached",timeout:3000});
    await page.screenshot({
      path:path.resolve(ROOT,"artifacts/next/motion-final-duel-erosion-390.png"),
      fullPage:true
    });
    const committed=await readGame(page);
    assert.equal(committed.events.at(-1).erodedCount,1);
    assert.equal(committed.ashes.length,duel.ashes.length+1);
  });
  console.log("PASS React parity: off-turn bot SLAM, SNAP burn, Final Duel top-card erosion");
}

async function privateTournament(browser,server){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const page=await context.newPage();
 const guestContext=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const guest=await guestContext.newPage();
 await page.addInitScript(()=>{Object.defineProperty(navigator,"share",{configurable:true,value:async payload=>{window.__testInvite=payload;}});});
 try{
  await page.goto(WEB+"/play");
  await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
  await page.getByRole("textbox",{name:"Your name"}).fill("Tournament host");
  if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
  await page.getByRole("combobox",{name:"Humans"}).selectOption("2");
  if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
  await page.getByRole("combobox",{name:"Table format"}).selectOption("3");
  await page.getByRole("button",{name:/Create a room/}).click();
  await page.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
  const code=new URL(page.url()).searchParams.get("room");
  await page.locator(".arena-menu summary").click();
  await page.getByRole("button",{name:"Share room invitation"}).click();
  const share=page.getByRole("dialog",{name:"Think you can beat me?"});
  await share.getByRole("link",{name:"Facebook"}).waitFor();
  assert.equal(new URL(await share.getByRole("link",{name:"Facebook"}).getAttribute("href")).searchParams.get("u"),WEB+"/challenge?room="+code);
  await page.screenshot({path:path.resolve(ROOT,"artifacts/next/social-invite-mobile.png")});
  await share.getByRole("button",{name:"Share / Messenger"}).click();
  const invite=await page.evaluate(()=>window.__testInvite);
  assert.equal(invite.url,WEB+"/challenge?room="+code);
  await share.getByRole("button",{name:"Close invitation"}).click();
  assert.deepEqual(Object.keys(invite).sort(),["text","title","url"]);
  await guest.goto(invite.url);
  await guest.getByRole("link",{name:/Accept challenge/}).click();
  await guest.getByRole("textbox",{name:"Your name"}).fill("Tournament guest");
  await guest.getByRole("button",{name:"Join table",exact:true}).click();
  await guest.getByRole("button",{name:"I'm ready"}).waitFor();
  for(let round=1;round<=3;round++){
   await page.getByText("Tournament · "+round+"/3",{exact:true}).waitFor();
   await page.getByRole("button",{name:"I'm ready"}).click();
   await guest.getByRole("button",{name:"I'm ready"}).click();
   await page.getByRole("button",{name:"Start round"}).click();
   await page.locator('.game-table-shell[data-phase="play"]').waitFor();
   server.send({type:"finish",code});
   const results=page.getByRole("region",{name:"Round results"});
   await results.waitFor({timeout:16000});
   const score=results.getByRole("region",{name:"Private table standings"});
   await score.getByText("You: #1 · "+round+" pts",{exact:true}).waitFor();
   assert.equal(await score.getByRole("row").count(),3);
   await page.screenshot({path:path.resolve(ROOT,"artifacts/next/tournament-"+round+".png"),fullPage:true,animations:"disabled"});
   if(round<3){
    await page.getByRole("button",{name:"Play another round"}).click();
    await page.getByRole("button",{name:"Deal again"}).click();
    await guest.getByText("1/2 humans ready for round "+(round+1),{exact:true}).waitFor();
    assert.equal(await page.locator('.game-table-shell').getAttribute("data-phase"),"over");
    if(round===1){
      // A reconnect must not auto-consent, revoke an existing vote or advance a round.
      await guest.reload({waitUntil:"domcontentloaded"});
      await guest.getByText("1/2 humans ready for round 2",{exact:true}).waitFor();
      assert.equal(new URL(guest.url()).searchParams.get("room"),code,"guest restores the same tournament");
      assert.equal(await guest.locator(".game-table-shell").getAttribute("data-phase"),"over");
      await page.reload({waitUntil:"domcontentloaded"});
      await page.getByRole("button",{name:"Cancel ready"}).waitFor();
      assert.equal(new URL(page.url()).searchParams.get("room"),code,"host restores the same tournament");
      assert.equal(await page.locator(".game-table-shell").getAttribute("data-phase"),"over");
      await guest.getByText("1/2 humans ready for round 2",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Cancel ready"}).click();
      await guest.getByText("0/2 humans ready for round 2",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Play another round"}).click();
      await page.getByRole("button",{name:"Deal again"}).click();
      await guest.getByText("1/2 humans ready for round 2",{exact:true}).waitFor();
    }
    await guest.getByRole("button",{name:"Play another round"}).click();
    await guest.getByRole("button",{name:"Deal again"}).click();
    await guest.getByRole("button",{name:"I'm ready"}).waitFor();
   }else{
    await score.getByRole("heading",{name:"Tournament host wins!"}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Play another round"}).count(),0);
    await page.getByRole("button",{name:"Back to lobby"}).click();
    if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
    await page.getByRole("combobox",{name:"Table format"}).waitFor();
   }
  }
  // A new room is a separate tournament. A real user can explicitly withdraw,
  // but no withdrawal is inferred from a reload or an ordinary disconnect.
  if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
  await page.getByRole("combobox",{name:"Humans"}).selectOption("1");
  if((await page.locator(".lobby-table-options").getAttribute("open"))===null)await page.locator(".lobby-table-options summary").click();
  await page.getByRole("combobox",{name:"Table format"}).selectOption("3");
  await page.getByRole("button",{name:/Create a room/}).click();
  await page.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
  const closedCode=new URL(page.url()).searchParams.get("room");
  assert.notEqual(closedCode,code);
  await page.getByRole("button",{name:"I'm ready"}).click();
  await page.getByRole("button",{name:"Start round"}).click();
  await page.locator('.game-table-shell[data-phase="play"]').waitFor();
  await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByText("Withdraw from tournament",{exact:true}).click();
  await page.getByRole("button",{name:"Confirm withdrawal"}).click();
  await page.getByRole("heading",{name:/Table\s*closed\./i}).waitFor();
  await page.getByText("No completed rounds.",{exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Play another round"}).count(),0);
  await page.reload();
  await page.getByRole("heading",{name:/Table\s*closed\./i}).waitFor();
  await page.getByRole("button",{name:"Back to lobby"}).click();
  console.log("PASS private tournament: native invite, two-human readiness and withdrawal, cumulative podium, final stop");
 }finally{await context.close();await guestContext.close()}
}

async function publicLaunch(browser){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const page=await context.newPage();
  try{
    await page.goto(WEB+"/");
    assert.match(await page.locator("h1").innerText(),/GOOD CARDS\.[\s\S]*BAD DECISIONS\./i);
    const stage = page.getByTestId("pile-city-stage");
    assert.equal(await stage.count(),1,"layered scene is the homepage hero");
    for (const layer of ["environment","lighting","characters","cards","effects"]) {
      assert.equal(await stage.locator('[data-scene-layer="'+layer+'"]').count(),1,"independent scene layer: "+layer);
    }
    assert.equal(await stage.getByRole("link",{name:"Play now",exact:true}).getAttribute("href"),"/play#play-bot");
    assert.equal(await stage.getByRole("link",{name:"How to play",exact:true}).getAttribute("href"),"/how-to-play");
    assert.equal(await stage.getByRole("checkbox",{name:"Pause scene motion"}).count(),0,"motion control hidden under reduced motion");
    assert.ok(await stage.evaluate(el=>[...el.querySelectorAll("*")].every(node=>getComputedStyle(node).animationName==="none")),"reduced motion disables all scene animation");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"layered mobile homepage does not overflow");
    const art = await stage.locator("img").evaluateAll(async images=>{await Promise.all(images.map(img=>img.decode()));return images.every(img=>img.naturalWidth>0)});
    assert.ok(art,"scene uses loadable original assets");
    // Decorative character assets have a single editorial owner across routes.
    // Product card faces, brand, scenery, live gameplay and interactive player portrait choices are intentionally excluded.
    const artOwners=new Map();
    for(const route of ["/","/play","/play#private-table","/play#online-table","/profile","/how-to-play","/deck","/shop","/strategy","/play-with-friends","/press","/guides/shithead-vs-pileheads","/guides/shithead-card-game-rules"]){
      await page.goto(WEB+route);
      if(route==="/play#private-table")await page.locator('#private-table:not([hidden])').waitFor();
      if(route==="/play#online-table")await page.locator('#online-table:not([hidden])').waitFor();
      // The collection renders after hydration; wait so this check always sees it.
      if(route==="/profile")await page.getByRole("group",{name:"Choose character"}).waitFor();
      const portraits=await page.evaluate(()=>{
        const result=[];
        const pattern=/\/stack-media\/(?:pile-city\/mascot-[\w-]+|universe\/[\w-]+)\.webp/g;
        for(const el of document.querySelectorAll("main *")){
          if(!el.getClientRects().length||getComputedStyle(el).visibility==="hidden"||el.closest("[data-player-portrait-picker]"))continue;
          const values=[el instanceof HTMLImageElement?el.getAttribute("src")||"":"",getComputedStyle(el).backgroundImage];
          for(const pseudo of ["::before","::after"]){
            const style=getComputedStyle(el,pseudo);
            if(style.content!=="none"&&style.display!=="none")values.push(style.backgroundImage);
          }
          for(const asset of new Set(values.flatMap(value=>value.match(pattern)||[])))result.push(asset);
        }
        return result;
      });
      assert.equal(new Set(portraits).size,portraits.length,route+" must not repeat a decorative portrait");
      const owner=route.split("#")[0];
      for(const asset of portraits){
        assert.ok(!artOwners.has(asset)||artOwners.get(asset)===owner,asset+" belongs to "+artOwners.get(asset)+", not "+owner);
        artOwners.set(asset,owner);
      }
    }
    const sceneAsset = await page.request.get(WEB+"/stack-media/pile-city/environment.webp");
    assert.equal(sceneAsset.status(),200,"environment asset served by integrated deployment");
    for(const route of ["/how-to-play","/deck","/strategy","/guides/shithead-vs-pileheads"]){
      const response=await page.goto(WEB+route);
      assert.equal(response.status(),200);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://pileheads.com"+route);
      assert.equal(await page.locator("h1").count(),1);
      assert.ok(await page.locator(".public-card:not(.public-back)").first().evaluate(el=>el.getAttribute("src").startsWith("/stack-media/cards/")),"individual optimized card art");
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"public page has no horizontal overflow");
      await page.screenshot({path:path.resolve(ROOT,"artifacts/next/public-"+route.slice(1).replaceAll("/","-")+".png"),fullPage:true,animations:"disabled"});
    }
    await page.goto(WEB+"/play?room=bad");
    await page.getByText("This invitation link is incomplete or invalid.",{exact:false}).waitFor();
    assert.ok(await page.getByRole("form",{name:"Join an existing room"}).isVisible(),"invalid invitation offers a recovery path");
    await page.goto(WEB+"/play?room=ABCD1234");
    await page.getByRole("heading",{name:"Room ABCD1234"}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Join table",exact:true}).count(),1);
    assert.equal(await page.getByRole("button",{name:/Create a room/}).count(),0);
    await page.getByRole("button",{name:"Create a new room or choose another table"}).click();
    assert.equal(new URL(page.url()).search,"");
    const skip=page.getByRole("link",{name:"Skip to main content"});
    await skip.focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"lobby-choices","keyboard skip reaches game choices");
    assert.equal(await page.locator('.lobby-mode-switch [aria-current="true"]').getAttribute("data-mode"),"friends","leaving an invitation returns to multiplayer");
    await page.locator('.lobby-mode-switch [data-mode="solo"]').click();
    const solo=page.getByRole("region",{name:"Start playing"});
    await solo.getByRole("button",{name:"Play now",exact:true}).waitFor();
    assert.equal(await solo.locator(".cta").count(),1,"one primary start button");
    assert.equal(await solo.getByRole("radio",{name:"1 opponent"}).isChecked(),true,"a first game defaults to one opponent");
    assert.equal(await solo.getByRole("checkbox",{name:"Show tips"}).isChecked(),true,"tips are on for a new player");
    const modes=page.getByRole("navigation",{name:"Choose a play mode"});
    assert.equal(await modes.locator('[aria-current="true"]').getAttribute("data-mode"),"solo");
    assert.equal(await page.locator("#private-table").isVisible(),false,"only the active mode is visible");
    await modes.locator('[data-mode="friends"]').click();
    assert.equal(await modes.locator('[aria-current="true"]').getAttribute("data-mode"),"friends");
    assert.equal(await page.locator("#solo-table").isVisible(),false);
    assert.equal(await page.locator(".lobby-first-choices").isVisible(),false,"solo onboarding does not compete with friends or matchmaking");
    assert.equal(await page.locator("#online-table").isVisible(),false);
    const joinForm=page.getByRole("form",{name:"Join an existing room"});
    await joinForm.getByRole("textbox",{name:"Room code"}).waitFor();
    assert.equal(await joinForm.getByRole("button",{name:"Join",exact:true}).isEnabled(),false,"incomplete code cannot submit");
    assert.equal(await page.locator(".lobby-table-options").getAttribute("open"),null,"advanced options are collapsed by default");
    assert.equal(await page.getByRole("button",{name:/Create a room/}).isVisible(),true,"default room can be created without customization");
    await page.locator(".lobby-table-options summary").click();
    const humans=page.getByRole("combobox",{name:"Humans"});
    const bots=page.getByRole("combobox",{name:"Bots"});
    await humans.selectOption("5");
    assert.deepEqual(await bots.locator("option").allTextContents(),["0"]);
    await humans.selectOption("1");
    assert.deepEqual(await bots.locator("option").allTextContents(),["1","2","3","4"]);
    assert.equal(await bots.inputValue(),"1");
    await modes.locator('[data-mode="solo"]').click();
    await page.getByRole("button",{name:"Play now",exact:true}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("stack-next-local-save-v1")||"null")?.game?.phase==="play");
    assert.equal(await page.locator(".game-table-shell").getAttribute("data-turn"),"self");
    assert.equal((await readGame(page)).people.length,2);
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Resume game"}).waitFor();
    await page.getByText("Starting a new bot game replaces your saved local match.",{exact:false}).waitFor();
    const savedBefore=await page.evaluate(()=>localStorage.getItem("stack-next-local-save-v1"));
    await page.getByRole("button",{name:"Play now",exact:true}).click();
    const replace=page.getByRole("dialog",{name:"Replace saved game"});
    await replace.getByRole("button",{name:"Cancel",exact:true}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem("stack-next-local-save-v1")),savedBefore,"cancel preserves the unfinished game");
    await modes.locator('[data-mode="friends"]').click();
    assert.ok(await page.getByRole("button",{name:"Resume game"}).isVisible(),"active save is discoverable in any lobby mode");
    await page.getByRole("link",{name:"Add friends & manage rivalries",exact:true}).waitFor();
    await modes.locator('[data-mode="solo"]').click();
    assert.equal(await page.getByRole("button",{name:"Quick play",exact:true}).count(),0,"reserve Quick Play name for real opponents");
    await page.goto(WEB+"/");
    await page.getByRole("link",{name:"Resume game",exact:true}).click();
    await page.locator('.game-table-shell[data-phase="play"]').waitFor();
    console.log("PASS public launch: public routes, invite, constrained seats and one-click guided play");
  }finally{await context.close()}
}


async function quickPlayAccountReturn(browser){
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  try{
    const page=await context.newPage();
    let signedIn=false;
    await page.route("**/api/account",route=>{
      if(route.request().method()!=="GET")return route.continue();
      return route.fulfill({json:{enabled:true,profile:signedIn?{kind:"account",name:"Test rival",deck:"refined",expiresAt:new Date(Date.now()+86400000).toISOString()}:null,friendsAvailable:false}});
    });
    await page.route("**/api/matchmaking",route=>route.fulfill({json:{available:true,publicAccess:true,authorized:signedIn,...(signedIn?{status:{state:"idle"}}:{})}}));
    await page.goto(WEB+"/play#online-table");
    const signIn=page.getByRole("link",{name:"Sign in",exact:true});
    await signIn.waitFor();
    assert.equal(await signIn.getAttribute("href"),"/profile?next=quick-play");
    await signIn.click();
    await page.getByText("Sign in to return to Quick Play and find a real opponent.",{exact:true}).waitFor();
    // Simulate the same-tab callback, not a real provider login. No network credentials.
    await page.evaluate(()=>sessionStorage.setItem("pileheads.quick-play-return.v1",String(Date.now()+600000)));
    signedIn=true;
    await page.goto(WEB+"/profile");
    await page.waitForURL("**/play#online-table");
    await page.getByRole("button",{name:"Find opponent",exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("pileheads.quick-play-return.v1")),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem("stack-next-display-name")),"Test rival");
    signedIn=false;
    await page.evaluate(()=>sessionStorage.setItem("pileheads.quick-play-return.v1",String(Date.now()+600000)));
    await page.goto(WEB+"/profile?login=failed");
    await page.getByText("Sign-in was not completed. You can try again.",{exact:false}).waitFor();
    await page.getByRole("link",{name:"Back to Quick Play",exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("pileheads.quick-play-return.v1")),null);
    await page.goto(WEB+"/profile#hq-friends");
    await page.getByText("Sign in to add friends, challenge rivals and keep score together.",{exact:true}).waitFor();
    assert.equal(await page.locator("#hq-friends").count(),1);
    signedIn=true;
    await page.reload();
    await page.getByText("Friend connections are not available right now.",{exact:false}).waitFor();
    assert.equal(await page.locator("#hq-friends").count(),1);
    console.log("PASS account journey: Quick Play intent, successful and failed callback, friends discovery");
  }finally{await context.close()}
}


async function rivalryDataAcceptance(browser){
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  try{
    const page=await context.newPage();
    const id="4c0c6815-e56b-4e6f-a6e3-000000000001";
    const friend={id,name:"Casey",connectedAt:"2026-12-01T10:00:00Z"};
    const stats={games:3,higher:2,duels:2,duelWins:1,groupGames:1,groupHigher:1,streak:-1,recent:["L","W","W"]};
    const round={playedAt:"2026-12-02T10:00:00Z",round:1,players:2,humans:2,place:1,rulesVersion:"pilehead-1.8.0",endgameRule:"classic",roundLimit:null};
    let statusCalls=0;
    await page.route("**/api/account",route=>{
      const req=route.request();
      if(req.method()==="GET")return route.fulfill({json:{enabled:true,profile:{kind:"account",name:"Test player",deck:"refined",expiresAt:new Date(Date.now()+86400000).toISOString()},friendsAvailable:true,extendedRivalriesEnabled:true,friendshipRivalriesEnabled:true}});
      const action=req.postDataJSON()?.action;
      if(action==="friend-list")return route.fulfill({json:{ok:true,friends:[friend],next:null}});
      if(action==="rivalry-extended-list")return route.fulfill({json:{ok:true,rivals:[{id,name:friend.name,stats,challenge:null,outgoing:false}]}});
      if(action==="rivalry-extended-status"){
        statusCalls++;
        return route.fulfill({json:{ok:true,active:true,automatic:true,stats:statusCalls===1?{...stats,higher:99}:stats}});
      }
      if(action==="history")return route.fulfill({json:{available:true,rounds:[round,{...round,players:3,humans:1,place:3}]}});
      return route.continue();
    });
    await page.goto(WEB+"/profile#hq-friends");
    const crew=page.getByRole("region",{name:"Friends",exact:true});
    await crew.getByText("2–1 · 3 rounds",{exact:true}).waitFor();
    await crew.getByRole("button",{name:"Stats for Casey",exact:true}).click();
    const rivalry=crew.getByRole("region",{name:"Rivalry with Casey",exact:true});
    await rivalry.getByRole("alert").waitFor();
    assert.equal(await rivalry.getByText("99",{exact:true}).count(),0,"invalid shared score must not render");
    await rivalry.getByRole("button",{name:"Retry loading stats"}).click();
    await rivalry.getByText("67% of shared rounds ranked higher · 3 encounters",{exact:true}).waitFor();
    await rivalry.getByText("Casey finished ahead last time.",{exact:true}).waitFor();
    const recent=rivalry.getByLabel("Recent pairwise results, newest first");
    assert.deepEqual(await recent.locator("span").allTextContents(),["↓","↑","↑"]);
    assert.match(await rivalry.innerText(),/Head-to-head:\s*1 wins \/ 1 losses/);
    assert.match(await rivalry.innerText(),/Group games:\s*ranked higher 1 of 1/);
    assert.equal(await rivalry.getByRole("link",{name:"Challenge again"}).getAttribute("href"),"/play#rival="+id);
    assert.equal(statusCalls,2);
    const history=page.getByRole("region",{name:"Saved round history",exact:true});
    await history.getByText("Scores shared with friends are separate from this optional personal history.",{exact:false}).waitFor();
    assert.equal(await history.locator(".history-round-list li").count(),2);
    await history.getByText("1 human · 2 bots",{exact:true}).waitFor();
    await history.getByRole("button",{name:"Pilehead",exact:true}).click();
    assert.equal(await history.locator(".history-round-list li").count(),1);
    await history.getByText("1 human · 2 bots",{exact:true}).waitFor();
    await rivalry.getByText("67% of shared rounds ranked higher · 3 encounters",{exact:true}).waitFor();
    await history.getByRole("button",{name:"All rounds",exact:true}).click();
    assert.equal(await history.locator(".history-round-list li").count(),2);
    console.log("PASS rivalry data: malformed score retry, pairwise/group/duel/streak presentation, separate bot-inclusive personal history");
  }finally{await context.close()}
}

async function multiplayerLobbyMatchmaking(browser) {
  const offer="12345678-1234-4234-8234-123456789abc";
  const assigned={state:"assigned",offer,canRelease:false,canRecover:true};
  const code="ABCDEFGH",session="A".repeat(43);
  for(const existing of [false,true]){
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
    try{
      const page=await context.newPage();
      const commands=[];
      let state=existing?assigned:{state:"idle"};
      await page.route("**/api/matchmaking",async route=>{
        const action=route.request().method()==="POST"?route.request().postDataJSON().action:"status";
        commands.push(action);
        if(action==="join")state={state:"offered",offer,expiresAt:new Date(Date.now()+60000).toISOString(),ownReady:false,rivalReady:true};
        if(action==="accept")state=assigned;
        const response={available:true,authorized:true,publicAccess:true,status:state,serverNow:Date.now()};
        if(action==="recover")response.seat={code,seat:0,session};
        await route.fulfill({json:response});
      });
      await page.goto(WEB+"/play#online-table");
      if(existing){
        await page.getByRole("button",{name:"Enter table",exact:true}).waitFor();
        assert.equal(commands.includes("recover"),false,"existing assignments require an explicit recovery");
        await page.getByRole("button",{name:"Enter table",exact:true}).click();
      }else{
        await page.getByRole("button",{name:"Find opponent",exact:true}).click();
        await page.getByRole("button",{name:"Accept match",exact:true}).click();
      }
      await page.waitForURL("**/play?room="+code);
      assert.equal(await page.evaluate(code=>localStorage.getItem("stack-next-room-"+code),code),session);
      assert.equal(commands.filter(a=>a==="recover").length,1,"one seat recovery per entry");
      assert.equal(commands.filter(a=>a==="accept").length,existing?0:1);
    }finally{await context.close()}
  }
  console.log("PASS Quick Play: fresh ready check auto-enters, existing assignment requires manual recovery");
}

async function unifiedNavigationScenario(browser) {
  for (const width of [320,390,768,1440]) {
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
    try {
      const page=await context.newPage();
      for (const route of ["/","/how-to-play","/deck","/play","/profile","/shop"]) {
        await page.goto(WEB+route);
        if(route==="/play"){
          const hud=page.locator(".game-room-hud");
          await hud.waitFor();
          assert.ok(await hud.evaluate(el=>el.getBoundingClientRect().height<=85),"compact game HUD");
          assert.equal(await page.locator(".game-room-heading-art").count(),0,"heading is typography only");
          assert.equal(await page.locator('[data-mode="solo"] .game-room-mode-art').count(),1,"Solo keeps its mascot");
          assert.equal(await page.locator("#solo-start > h2").evaluate(el=>getComputedStyle(el,"::after").content),"none","Solo panel does not repeat the mascot");
          assert.equal(await hud.locator(".stack-skip-link").evaluate(el=>getComputedStyle(el).clipPath),"inset(50%)","skip link is visually hidden until focused");
          const modeNav=page.getByRole("navigation",{name:"Choose a play mode"});
          const geometry=await modeNav.evaluate(el=>({bottom:el.getBoundingClientRect().bottom,width:el.scrollWidth,client:el.clientWidth}));
          assert.ok(geometry.bottom<=900&&geometry.width<=geometry.client+2,"all modes visible in initial viewport");
          const menuGeometry=await modeNav.evaluate(el=>({width:el.getBoundingClientRect().width,tiles:[...el.querySelectorAll("a")].map(a=>a.getBoundingClientRect().width)}));
          assert.ok(menuGeometry.tiles.every(w=>w>=75),"each poster remains readable");
          assert.ok(await modeNav.locator(".game-room-mode-art").first().isVisible(),"artwork remains visible on mobile");
          for(const mode of ["friends","online","solo"]){
            await modeNav.locator('[data-mode="'+mode+'"]').click();
            await page.locator('.ge5-lobby[data-play-mode="'+mode+'"]').waitFor();
            const updated=await modeNav.evaluate(el=>({width:el.getBoundingClientRect().width,tiles:[...el.querySelectorAll("a")].map(a=>a.getBoundingClientRect().width)}));
            assert.ok(Math.abs(updated.width-menuGeometry.width)<2&&updated.tiles.every((w,i)=>Math.abs(w-menuGeometry.tiles[i])<2),"mode switch preserves menu geometry at "+width+"px");
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"mode fits "+width+"px");
          }

          assert.equal(await page.getByRole("region",{name:"Offline table"}).count(),0,"offline controls do not occupy the lobby");
          await hud.getByRole("button",{name:"Game settings",exact:true}).click();
          await page.getByRole("dialog",{name:"Game settings"}).waitFor();
          await page.getByRole("button",{name:"Done",exact:true}).click();
          await hud.locator("summary").click();
          const nav=page.getByRole("navigation",{name:"Main navigation"});
          assert.deepEqual(await nav.locator("a").allTextContents(),["Game room","Friends & rivals","How to play","The deck","Our story","Physical deck","Home"]);
          await hud.locator("summary").click();
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"game room fits "+width);
        }else{
          const hud=page.locator(".game-room-hud");
          await hud.waitFor();
          assert.ok(await hud.evaluate(el=>el.getBoundingClientRect().height<=85),route+" compact game HUD");
          assert.equal(await hud.getByRole("link",{name:"Play",exact:true}).count(),1);
          await hud.locator("summary").click();
          const nav=page.getByRole("navigation",{name:"Main navigation"});
          assert.equal(await nav.count(),1,route+" has one main navigation");
          assert.deepEqual(await nav.locator("a").allTextContents(),["Game room","Friends & rivals","How to play","The deck","Our story","Physical deck","Home"]);
          const current=route==="/profile"?hud.getByRole("link",{name:"Your profile"}):nav.locator('[aria-current="page"]');
          assert.equal(await current.getAttribute("href"),route);
          assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth+2&&el.getBoundingClientRect().right<=innerWidth+2),route+" navigation fits "+width);
          await hud.locator("summary").click();
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),route+" page fits "+width);
          assert.equal(await page.locator(".game-world").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(16, 54, 56)",route+" shared game background");
        }
        if(width===390||width===1440){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.resolve(ROOT,"artifacts/next/site-"+(route.slice(1)||"home")+"-"+width+".png"),fullPage:true,animations:"disabled"});}
      }
      await page.goto(WEB+"/play#private-table");
      await page.locator('.ge5-lobby[data-play-mode="friends"]').waitFor();
      await page.getByRole("form",{name:"Join an existing room"}).waitFor();
      assert.equal(await page.locator("#solo-table").isVisible(),false,"mode deep link opens the requested scene");
      if(width===390||width===1440){
        await page.evaluate(()=>document.fonts.ready);
        await page.screenshot({path:path.resolve(ROOT,"artifacts/next/ge5-lobby-friends-"+width+".png"),fullPage:true,animations:"disabled"});
      }
      await page.locator('.lobby-mode-switch [data-mode="online"]').click();
      const preview=page.getByRole("region",{name:"Find an online opponent"});
      await preview.getByText("Find a real rival in a three-round match.",{exact:false}).waitFor();
      assert.equal(await page.locator("#private-table").isVisible(),false);
      if(width===390||width===1440){
        await page.screenshot({path:path.resolve(ROOT,"artifacts/next/ge5-lobby-online-"+width+".png"),fullPage:true,animations:"disabled"});
      }
      assert.ok(page.url().endsWith("/play#online-table"),"Quick Play stays in the lobby");
      await page.goto(WEB+"/quick-play");
      await page.waitForURL("**/play#online-table");
      await page.getByText("Quick Play is not open yet.",{exact:false}).waitFor();
      assert.equal(await page.getByRole("button",{name:"Find opponent",exact:true}).count(),0,"disabled queue cannot be entered");
      await page.getByRole("link",{name:"Play against a bot",exact:true}).click();
      await page.locator('.ge5-lobby[data-play-mode="solo"]').waitFor();
      await page.goto(WEB+"/deck-updates");
      const menu=page.locator(".game-room-menu");
      const menuTrigger=menu.locator("summary");
      await menuTrigger.click();
      const menuNav=page.getByRole("navigation",{name:"Main navigation"});
      assert.equal(await menuNav.count(),1);
      await menuNav.getByRole("link",{name:"How to play",exact:true}).focus();
      await page.keyboard.press("Escape");
      assert.equal(await menu.evaluate(el=>el.open),false,"Escape dismisses the game menu");
      assert.equal(await menuTrigger.evaluate(el=>document.activeElement===el),true,"Escape restores trigger focus");
      await menuTrigger.click();
      // The dropdown can cover the heading at narrow widths. Hit-test a real
      // non-interactive point outside it rather than forcing a covered click.
      const outside=await page.evaluate(()=>{
        for(let y=8;y<innerHeight;y+=24)for(let x=8;x<innerWidth;x+=24){
          const el=document.elementFromPoint(x,y);
          if(el&&!el.closest(".game-room-menu,a,button,input,select,textarea,label,summary,[role=button],[role=dialog]"))return {x,y};
        }
        return null;
      });
      assert.ok(outside,"a reachable outside dismissal target exists");
      await page.mouse.click(outside.x,outside.y);
      assert.equal(await menu.evaluate(el=>el.open),false,"outside interaction dismisses the game menu");
      await menuTrigger.click();
      await menuTrigger.click();
      assert.equal(await menu.evaluate(el=>el.open),false,"native disclosure toggling remains intact");
      assert.equal(await page.getByRole("heading",{name:"Deck updates"}).count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"deck updates fits "+width);
      await page.goto(WEB+"/play");
      await page.getByRole("button",{name:"Choose my opening cards first"}).click();
      await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Rules",exact:true}).click();
      const dialog=page.getByRole("dialog",{name:"PILEHEADS quick rules"});
      assert.equal(await dialog.count(),1);
      assert.ok(await dialog.evaluate(el=>getComputedStyle(el).fontFamily.includes("system-ui")),"shared body typography");
      const rulesCopy=await dialog.innerText();
      assert.match(rulesCopy,/while 5 DOWN is active/,"official game uses the official card name");
      assert.doesNotMatch(rulesCopy,/\bUNDER\b/,"retired card never appears in new-game rules");
      assert.match(rulesCopy,/play all four identical cards onto a nonempty pile/,"independent SLAM is explained");
      if(await dialog.getByText("SKIP",{exact:true}).count())assert.match(rulesCopy,/Skip one active player per SKIP played/,"stacked SKIP explanation");
      await dialog.getByRole("button",{name:"Back to table"}).click();
      assert.equal(await dialog.count(),0);
    } finally {await context.close();}
  }
  console.log("PASS shared navigation: seven routes, game dialog, current-page state and four viewport widths");
}

async function deniedTabletopStorageScenario(browser) {
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  try {
    await context.addInitScript(() => {
      const read=Storage.prototype.getItem, write=Storage.prototype.setItem;
      const denied=key=>String(key).startsWith("stack-next-")||key==="stack-final-duel-default-v1";
      Storage.prototype.getItem=function(key){
        if(denied(key))throw new DOMException("Storage denied","SecurityError");
        return read.call(this,key);
      };
      Storage.prototype.setItem=function(key,value){
        if(denied(key))throw new DOMException("Storage denied","QuotaExceededError");
        return write.call(this,key,value);
      };
    });
    const page=await context.newPage();
    await page.goto(WEB+"/play");
    await page.getByRole("button",{name:"Play now",exact:true}).click();
    await page.locator('.game-table-shell[data-phase="play"]').waitFor();
    await page.goto(WEB+"/play");
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole("textbox",{name:"Your name"}).fill("Storage-limited host");
    await page.getByRole("button",{name:/Create a room/}).click();
    await page.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
    await page.getByRole("button",{name:"I'm ready"}).waitFor();
    await page.getByText("This browser cannot save your room session. Keep this tab open to retain your seat.",{exact:true}).waitFor();
    await page.getByRole("button",{name:"I'm ready"}).click();
    await page.getByRole("button",{name:"Change cards",exact:true}).waitFor();
    console.log("PASS tabletop local play and authenticated online actions with denied preference/session storage");
  } finally { await context.close(); }
}

async function unknownResultRecoveryScenario(browser) {
  const hostCtx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
  const guestCtx=await browser.newContext({viewport:{width:360,height:740},reducedMotion:"reduce"});
  try {
    await hostCtx.addInitScript(()=>{
      Object.defineProperty(AbortSignal,"any",{configurable:true,value:undefined});
    });
    const host=await hostCtx.newPage(),guest=await guestCtx.newPage();
    await host.goto(WEB+"/play");
    await host.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await host.getByRole("textbox",{name:"Your name"}).fill("Recovery host");
    await host.getByRole("button",{name:/Create a room/}).click();
    await host.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
    const code=new URL(host.url()).searchParams.get("room");
    await guest.goto(WEB+"/play?room="+code);
    await guest.getByRole("textbox",{name:"Your name"}).fill("Recovery guest");
    await guest.getByRole("button",{name:"Join table",exact:true}).click();
    await guest.getByRole("button",{name:"I'm ready"}).waitFor();
    await host.getByRole("button",{name:"I'm ready"}).click();
    await guest.getByRole("button",{name:"I'm ready"}).click();
    await host.getByRole("button",{name:"Start round"}).click();
    await host.getByRole("heading",{name:"Your move."}).waitFor();
    let moves=0,readsAfterDrop=0,dropped=false;
    await host.route("**/api/pilehead",async route=>{
      const body=route.request().postDataJSON();
      if(body?.action==="move"){
        moves++;
        const response=await route.fetch();
        assert.ok(response.ok(),"server must commit the move before its response is lost");
        dropped=true;
        await route.abort("failed");
        return;
      }
      if(dropped&&body?.action==="state")readsAfterDrop++;
      await route.continue();
    });
    await host.locator(".player-hand .card-hit").first().click();
    await host.getByRole("button",{name:/Play cards/}).click();
    await host.getByText("Table synchronized. Check the latest state before playing again.",{exact:true}).waitFor();
    assert.ok(readsAfterDrop>0,"unknown-result recovery must request authoritative state");
    await Promise.all([host,guest].map(page=>page.locator(".pile-slot.played .pile-layer").first().waitFor()));
    const view=await host.evaluate(async code=>{
      const token=localStorage.getItem("stack-next-room-"+code);
      const response=await fetch("/api/pilehead",{method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({action:"state",code})});
      return response.json();
    },code);
    assert.equal(view.game.moves,1,"committed card must appear exactly once");
    assert.equal(moves,1,"an unknown-result command must never be replayed");
    console.log("PASS unknown-result move reconciles via read-only state without AbortSignal.any or duplicate action");
  } finally {await hostCtx.close();await guestCtx.close();}
}

async function main() {
  fs.mkdirSync(path.resolve(ROOT, "artifacts/next"), {recursive:true});
  const apiProc = fork(path.resolve(ROOT, "scripts/render-server.cjs"), [], {
    execArgv: ["--require", path.resolve(ROOT, "tests/fixtures/mock-neon-room.cjs")],
    env: { ...process.env, NODE_ENV: "test", PORT: String(WEB_PORT),
      PILEHEAD_DATABASE_URL: "postgresql://fake:fake@neon.invalid/stack",
      STACK_TEST_WS_HEARTBEAT_MS: "200" },
    stdio: ["ignore", "pipe", "pipe", "ipc"]
  });
  let apiLog = "";
  apiProc.stdout.on("data", b => apiLog += b.toString());
  apiProc.stderr.on("data", b => apiLog += b.toString());
  let browser;
  try {
    await waitReady(WEB + "/livez", () => apiLog);
    for (const route of ["/", "/pilehead/index.html", "/play", "/play/", "/stack", "/stack/"]) {
      const response = await fetch(WEB + route);
      assert.equal(response.status, 200, "single-server route must work: " + route);
    }
    const legacy = await fetch(WEB + "/pilehead/index.html?room=ABCDEFGH", {redirect:"manual"});
    assert.equal(legacy.status,308);
    assert.equal(legacy.headers.get("location"),"/play?room=ABCDEFGH");
    const main = await (await fetch(WEB + "/")).text();
    assert.match(main, /_next\/static\//, "root must be the Next homepage");
    const html = await (await fetch(WEB + "/play")).text();
    assert.match(html, /_next\/static\//, "Next scripts must be included");
    browser = await chromium.launch({ headless: true });
    console.log("PASS one Render server: /stack, /play, Next assets and API use one origin");
    // Select a focused browser scenario on a slower, self-hosted sandbox.
    // With no selection, keep the complete production acceptance unchanged.
    const selected=process.env.STACK_ACCEPTANCE_SCENARIO;
    if(selected){
      const scenarios={
        launch:()=>publicLaunch(browser),
        sameOriginNavigation:()=>sameOriginNavigation(browser),
        unifiedNavigation:()=>unifiedNavigationScenario(browser),
        matchmakingLobby:()=>multiplayerLobbyMatchmaking(browser),
        accountJourney:()=>quickPlayAccountReturn(browser),
        rivalryData:()=>rivalryDataAcceptance(browser),
        sceneMotion:()=>require("./stack-scene-motion-browser.cjs").runSceneMotionScenarios(browser,WEB),
        brand:()=>brandCaptureScenarios(browser),
        local:()=>localScenarios(browser),
        motion:()=>sharedMoveAnimationScenarios(browser),
        dump:()=>dumpSeatTargetScenario(browser),
        handOverlap:()=>overlappedHandScenario(browser),
        boomerang:()=>dumpBoomerangScenario(browser),
        consequences:()=>turnConsequenceScenario(browser),
        online:()=>onlineScenarios(browser,apiProc),
        tournament:()=>privateTournament(browser,apiProc),
        onlineSeats:()=>onlineMixedSeatScenarios(browser),
        seats:()=>seatLayoutScenarios(browser),
        viewport:()=>viewportResilienceScenarios(browser),
        hand:()=>adaptiveHandFitScenarios(browser),
        rematch:()=>localStarterAndRematchScenario(browser),
        tableFeel:()=>tableFeelScenario(browser),
        finalCard:()=>finalCardPresentationScenario(browser),
        round:()=>roundChoreographyScenario(browser),
        feedback:()=>feedbackSettingsScenario(browser),
        playtestInsights:()=>playtestInsightsScenario(browser),
        consentedFunnel:()=>consentedFunnelScenario(browser),
        deckWaitlist:()=>deckWaitlistScenario(browser),
        drills:()=>specialMoveDrillsScenario(browser),
        interrupts:()=>localInterruptParityScenarios(browser),
        mixed:()=>mixedBotScenarios(browser),
        storage:()=>deniedTabletopStorageScenario(browser),
        unknownResult:()=>unknownResultRecoveryScenario(browser),
        recovery:()=>abandonedRoomScenario(browser)
      };
      if(!Object.hasOwn(scenarios,selected)) throw Error("Unknown PILEHEADS browser scenario: "+selected);
      await scenarios[selected]();
      return;
    }

    await publicLaunch(browser);
    await unifiedNavigationScenario(browser);
    await multiplayerLobbyMatchmaking(browser);
    await quickPlayAccountReturn(browser);
    await rivalryDataAcceptance(browser);
    await brandCaptureScenarios(browser);
    await sameOriginNavigation(browser);
    await require("./stack-scene-motion-browser.cjs").runSceneMotionScenarios(browser,WEB);
    await endgameSettingsAndBridge(browser);
    await localScenarios(browser);
    await seatLayoutScenarios(browser);
    await viewportResilienceScenarios(browser);
    await adaptiveHandFitScenarios(browser);
    await guidedPracticeScenario(browser);
    await roundChoreographyScenario(browser);
    await feedbackSettingsScenario(browser);
    await playtestInsightsScenario(browser);
    await consentedFunnelScenario(browser);
    await deckWaitlistScenario(browser);
    await specialMoveDrillsScenario(browser);
    await localStarterAndRematchScenario(browser);
    await tableFeelScenario(browser);
    await finalCardPresentationScenario(browser);
    await localInterruptParityScenarios(browser);
    await onlineScenarios(browser, apiProc);
    await privateTournament(browser, apiProc);
    await onlineMixedSeatScenarios(browser);
    await dumpSeatTargetScenario(browser);
    await overlappedHandScenario(browser);
    await dumpBoomerangScenario(browser);
    await turnConsequenceScenario(browser);
    await sharedMoveAnimationScenarios(browser);
    await mixedBotScenarios(browser);
    await abandonedRoomScenario(browser);
    await deniedTabletopStorageScenario(browser);
    await unknownResultRecoveryScenario(browser);
  } catch (e) {
    console.error("Next browser acceptance failed:", e);
    console.error("INTEGRATED SERVER LOGS", apiLog.slice(-6000));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    apiProc.kill("SIGTERM");
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
