const assert = require("node:assert/strict");
const { chromium } = require("playwright");

// Run against an integrated local build or the PR preview, not production.
const base = (process.env.PILEHEADS_MOTION_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const prefix = "pileheads-scene:";

async function installRecorder(context, preference) {
  await context.addInitScript(({ preference, prefix }) => {
    if (preference) localStorage.setItem("stack-motion-level-v1", preference);
    window.__sceneMotionLog = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      queueMicrotask(() => {
        if (animation.id.startsWith(prefix)) window.__sceneMotionLog.push(animation.id);
      });
      return animation;
    };
  }, { preference, prefix });
}

async function expectMotion(page, kind) {
  await page.waitForFunction(id => window.__sceneMotionLog.includes(id), prefix + kind);
}

async function exercise(browser, { width, reducedMotion, preference }) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion,
    isMobile: width < 500, hasTouch: width < 500,
  });
  const errors = [];
  try {
    await installRecorder(context, preference);
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + "/");
    await page.locator("html[data-pileheads-motion]").waitFor({ state: "attached" });
    assert.deepEqual(await page.evaluate(() => window.__sceneMotionLog), [], "cold load must not animate");
    const reduced = reducedMotion === "reduce" || preference === "reduced";
    assert.equal(await page.locator("html").getAttribute("data-pileheads-motion"), reduced ? "reduced" : preference || "balanced");

    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Play online" }).click();
    await page.waitForURL(/\/play\/?(?:\?.*)?$/);
    await page.getByRole("button", { name: "Learn with a bot" }).waitFor();
    if (!reduced) await expectMotion(page, "route-title");

    await page.getByRole("button", { name: "Learn with a bot" }).click();
    await page.locator(".game-table-shell").waitFor();
    if (!reduced) await expectMotion(page, "table-reveal");
    const hand = page.locator(".player-hand .card-hit");
    await hand.first().waitFor();
    const before = await page.locator(".tabletop").boundingBox();
    assert.ok(before.width > 0 && before.height > 0);

    await page.getByRole("button", { name: "Rules", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "PILEHEADS quick rules" });
    await dialog.waitFor();
    if (!reduced) await expectMotion(page, "panel");
    await dialog.getByRole("button", { name: "Back to table" }).click();
    await dialog.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Start round" }).click();
    await page.locator('.game-table-shell[data-phase="play"]').waitFor();
    await hand.first().waitFor();

    if (reduced) assert.deepEqual(await page.evaluate(() => window.__sceneMotionLog), [], "reduced mode cannot run scene animations");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), "scene motion must not cause horizontal overflow");
    assert.deepEqual(errors, [], "no client errors");
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await exercise(browser, { width: 1440, reducedMotion: "no-preference" });
    await exercise(browser, { width: 390, reducedMotion: "no-preference", preference: "full" });
    await exercise(browser, { width: 390, reducedMotion: "reduce", preference: "full" });
    await exercise(browser, { width: 1440, reducedMotion: "no-preference", preference: "reduced" });
    console.log("PASS scene motion: route, table, dialog, immediate play, mobile, OS and in-game reduced motion");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
