const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

// Run against an integrated local build; no preview deployment is required.
const defaultBase = (process.env.PILEHEADS_MOTION_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const prefix = "pileheads-scene:";

async function installRecorder(context, preference, disableNative) {
  await context.addInitScript(({ preference, prefix, disableNative }) => {
    if (preference) localStorage.setItem("stack-motion-level-v1", preference);
    window.__sceneMotionLog = [];
    window.__nativeCutLog = [];
    window.__sceneCutTypes = [];
    window.__sceneTargets = [];
    if (disableNative) Object.defineProperty(document, "startViewTransition", {value: undefined, configurable: true});
    const start = document.startViewTransition?.bind(document);
    if (start) document.startViewTransition = (...args) => {
      const transition = start(...args);
      window.__nativeCutLog.push("started");
      window.__sceneCutTypes.push(document.documentElement.dataset.sceneCut);
      transition.ready.then(() => window.__nativeCutLog.push("ready"), () => window.__nativeCutLog.push("skipped"));
      return transition;
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      queueMicrotask(() => {
        if (animation.id.startsWith(prefix)) {
          window.__sceneMotionLog.push(animation.id);
          window.__sceneTargets.push({ id: animation.id, interactiveBoard: this.matches(".tabletop, .card-hit, .player-hand") });
        }
      });
      return animation;
    };
  }, { preference, prefix, disableNative });
}

async function expectMotion(page, kind) {
  await page.waitForFunction(id => window.__sceneMotionLog.includes(id), prefix + kind);
}

async function exercise(browser, base, { width, reducedMotion, preference, disableNative = false }) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion,
    isMobile: width < 500, hasTouch: width < 500,
    ...(process.env.PILEHEADS_MOTION_VIDEO === "1" ? {recordVideo:{dir:path.resolve(__dirname,"../artifacts/next/scene-video"),size:{width,height:900}}} : {}),
  });
  const errors = [];
  try {
    await installRecorder(context, preference, disableNative);
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + "/");
    await page.locator("html[data-pileheads-motion]").waitFor({ state: "attached" });
    assert.deepEqual(await page.evaluate(() => window.__sceneMotionLog), [], "cold load must not animate");
    const reduced = reducedMotion === "reduce" || preference === "reduced";
    const stage = page.getByTestId("pile-city-stage");
    await stage.waitFor();
    const characters = stage.locator("[data-scene-character]");
    const names = await characters.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).animationName));
    if (reduced) assert.ok(names.every(name => name === "none"), "all ambient motion respects reduced preference");
    else {
      assert.equal(new Set(names).size, 4, "each title-scene character has an independent rhythm");
      await stage.getByRole("checkbox", { name: "Pause scene motion" }).check();
      assert.ok(await characters.evaluateAll(nodes => nodes.every(node => getComputedStyle(node).animationPlayState === "paused")), "manual pause stops every character");
      await stage.getByRole("checkbox", { name: "Pause scene motion" }).uncheck();
      await page.evaluate(() => window.scrollTo({top: document.documentElement.scrollHeight, behavior: "instant"}));
      await page.waitForFunction(() => document.querySelector('[data-testid="pile-city-stage"]')?.getAttribute("data-scene-ambient") === "paused");
      await page.evaluate(() => window.scrollTo({top: 0, behavior: "instant"}));
      await page.waitForFunction(() => document.querySelector('[data-testid="pile-city-stage"]')?.getAttribute("data-scene-ambient") === "active");
    }
    assert.equal(await page.locator("html").getAttribute("data-pileheads-motion"), reduced ? "reduced" : preference || "balanced");

    await page.getByRole("link", { name: /^(?:Play online|Play free online|Play now)$/i }).first().click();
    await page.waitForURL(/\/play\/?(?:\?.*)?$/);
    await page.getByRole("button", { name: "Learn with a bot" }).waitFor();
    if (!reduced) {
      await page.waitForFunction(() => window.__sceneMotionLog.includes("pileheads-scene:route-title") || window.__nativeCutLog.includes("ready") || window.__nativeCutLog.includes("skipped"));
      if (disableNative) {
        await expectMotion(page, "route-title");
        await expectMotion(page, "route-art");
        await expectMotion(page, "lobby-ticket-art");
        assert.deepEqual(await page.evaluate(() => window.__nativeCutLog), []);
      } else {
        assert.ok(await page.evaluate(() => window.__nativeCutLog.includes("started")), "supported public navigation should start a real native transition");
        assert.ok(await page.evaluate(() => window.__sceneCutTypes.includes("camera")), "play navigation must use the camera shot");
        // A warmed repeat should produce a real snapshot, not merely a fallback.
        await page.goBack();
        await page.getByTestId("official-home").waitFor();
        await page.getByRole("link", { name: /^(?:Play online|Play free online|Play now)$/i }).first().click();
        await page.getByRole("button", { name: "Learn with a bot" }).waitFor();
        await page.waitForFunction(() => window.__nativeCutLog.includes("ready"));
      }
    } else assert.deepEqual(await page.evaluate(() => window.__nativeCutLog), []);
    await page.goBack();
    await page.getByTestId("official-home").waitFor();
    await page.goForward();
    await page.getByRole("button", { name: "Learn with a bot" }).waitFor();

    await page.getByRole("button", { name: "Learn with a bot" }).click();
    await page.locator(".game-table-shell").waitFor();
    if (!reduced) {
      await expectMotion(page, "table-reveal");
      await expectMotion(page, "table-light");
      await expectMotion(page, "scene-passage-table");
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".pileheads-scene-passage")].every(el=>getComputedStyle(el).pointerEvents==="none")),"camera passage cannot intercept play");
      assert.ok(await page.evaluate(() => window.__sceneTargets.every(target => !target.interactiveBoard)), "scene director must never animate the interactive tabletop or cards");
    }
    const hand = page.locator(".player-hand .card-hit");
    await hand.first().waitFor();
    const before = await page.locator(".tabletop").boundingBox();
    assert.ok(before.width > 0 && before.height > 0);

    const arenaMenu = page.locator(".arena-menu summary");
    if (await arenaMenu.count()) await arenaMenu.click();
    await page.getByRole("button", { name: "Rules", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "PILEHEADS quick rules" });
    await dialog.waitFor();
    if (!reduced) await expectMotion(page, "panel");
    await dialog.getByRole("button", { name: "Back to table" }).click();
    await dialog.waitFor({ state: "detached" });
    if (!reduced) {
      if (await arenaMenu.count()) await arenaMenu.click();
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const settings = page.getByRole("dialog", { name: "Game settings" });
      await settings.getByRole("combobox", { name: "Motion and effects" }).selectOption("reduced");
      assert.equal(await page.locator("html").getAttribute("data-pileheads-motion"), "reduced");
      await settings.getByRole("button", { name: "Back to table" }).click();
      const count = await page.evaluate(() => window.__sceneMotionLog.length);
      if (await arenaMenu.count()) await arenaMenu.click();
      await page.getByRole("button", { name: "Rules", exact: true }).click();
      await dialog.waitFor();
      assert.equal(await page.evaluate(() => window.__sceneMotionLog.length), count);
      await dialog.getByRole("button", { name: "Back to table" }).click();
    }
    await page.getByRole("button", { name: "Start round" }).click();
    await page.locator('.game-table-shell[data-phase="play"]').waitFor();
    await hand.first().waitFor();

    if (reduced) {
      assert.deepEqual(await page.evaluate(() => window.__sceneMotionLog), [], "reduced mode cannot run scene animations");
      assert.deepEqual(await page.evaluate(() => window.__nativeCutLog), [], "reduced mode cannot start native cuts");
    }
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-scene-cut"));
    assert.equal(await page.locator("html").getAttribute("data-scene-cut"), null, "native snapshot state is cleaned up");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), "scene motion must not cause horizontal overflow");
    await page.locator(".arena-menu summary").click();
    await page.getByRole("button",{name:"Leave table",exact:true}).click();
    await page.locator(".game-room-lobby").waitFor();
    await page.waitForFunction(()=>!document.querySelector(".pileheads-scene-passage"));
    assert.deepEqual(errors, [], "no client errors");
    if (!reduced) {
      const out = path.resolve(__dirname, "../artifacts/next");
      fs.mkdirSync(out, { recursive: true });
      await page.screenshot({path: path.join(out, "scene-motion-settled-" + width + ".png"), animations: "disabled"});
    }
  } finally { await context.close(); }
}

async function exerciseChapters(browser, base) {
  const context = await browser.newContext({viewport:{width:1280,height:900},reducedMotion:"no-preference"});
  try {
    await installRecorder(context, undefined, false);
    const page = await context.newPage();
    await page.goto(base + "/");
    await page.locator("html[data-pileheads-motion]").waitFor({state:"attached"});
    await page.locator(".game-room-menu summary").click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"The deck",exact:true}).click();
    await page.waitForURL(/\/deck\/?$/);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-scene-cut"));
    assert.ok(await page.evaluate(() => window.__sceneCutTypes.includes("deck")), "deck uses its own shot");
    await page.locator(".game-room-menu summary").click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"How to play",exact:true}).click();
    await page.waitForURL(/\/how-to-play\/?$/);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-scene-cut"));
    assert.ok(await page.evaluate(() => window.__sceneCutTypes.includes("paper")), "rules uses a paper shot");
    await page.locator(".game-room-hud").getByRole("link",{name:"PILEHEADS home",exact:true}).click();
    await page.waitForURL(/\/$/);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-scene-cut"));
    assert.ok(await page.evaluate(() => window.__sceneCutTypes.includes("return")), "home uses the return shot");
    // Simulate the visibility event deterministically; headless tabs need not
    // report OS backgrounding. A hidden scene must not delay navigation.
    const before = await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      return { cuts: window.__nativeCutLog.length, motion: window.__sceneMotionLog.length };
    });
    await page.getByRole("link", { name: /^(?:Play online|Play free online|Play now)$/i }).first().click();
    await page.waitForURL(/\/play\/?(?:\?.*)?$/);
    await page.getByRole("button", { name: "Learn with a bot" }).waitFor();
    assert.deepEqual(await page.evaluate(() => ({ cuts: window.__nativeCutLog.length, motion: window.__sceneMotionLog.length })), before, "hidden navigation must not start decorative work");
    assert.equal(await page.locator("html").getAttribute("data-pileheads-document"),"hidden","hidden document suppresses decorative queue pulses");
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
    assert.equal(await page.locator("html").getAttribute("data-pileheads-document"),"visible","restore visible document decoration");
  } finally { await context.close(); }
}

async function runSceneMotionScenarios(browser, base = defaultBase) {
  await exercise(browser, base, { width: 1440, reducedMotion: "no-preference" });
  await exercise(browser, base, { width: 390, reducedMotion: "no-preference", preference: "full" });
  await exercise(browser, base, { width: 390, reducedMotion: "reduce", preference: "full" });
  await exercise(browser, base, { width: 1440, reducedMotion: "no-preference", preference: "reduced" });
  await exercise(browser, base, { width: 768, reducedMotion: "no-preference", disableNative: true });
  await exerciseChapters(browser, base);
  console.log("PASS scene motion: native cut, unsupported fallback, route, history, table, dialog, live preference, mobile and reduced motion");
}
module.exports = {runSceneMotionScenarios};
if (require.main === module) {
  (async () => {
    const browser = await chromium.launch({ headless: true });
    try { await runSceneMotionScenarios(browser); }
    finally { await browser.close(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
