"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

type MotionLevel = "reduced" | "balanced" | "full";
type LogoOrigin = { destination: string; rect: DOMRect; capturedAt: number };

const preferenceKey = "stack-motion-level-v1";
const logoSelector = "[data-scene-logo],  .pileheads-masthead .stack-site-brand img, .game-room-hud .stack-site-brand img, .game-header .stack-site-brand img";
const panelSelector = ".game-modal, .react-pile-panel";
const settle = "cubic-bezier(.16, 1, .3, 1)";
const animationPrefix = "pileheads-scene:";
const cameraEase = "cubic-bezier(.22,.75,.22,1)";
const snapshotBudget = 300;
type SceneCut = "camera" | "return" | "deck" | "paper" | "profile" | "chapter";
function cutFor(from: string, to: string): SceneCut {
  if (to === "/") return "return";
  if (to === "/play" || to === "/quick-play") return "camera";
  if (to === "/deck" || to === "/shop") return "deck";
  if (to === "/how-to-play" || to === "/strategy" || to.startsWith("/guides/")) return "paper";
  if (to === "/profile") return "profile";
  return from === "/play" ? "return" : "chapter";
}
let previousPath: string | null = null;
let pendingLogo: LogoOrigin | null = null;
let sessionPreference: MotionLevel | null = null;

function routeKey(path: string) {
  return path.replace(/\/+$/, "") || "/";
}

function motionLevel(): MotionLevel {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "reduced";
  if (sessionPreference) return sessionPreference;
  try {
    const saved = window.localStorage.getItem(preferenceKey);
    if (saved === "reduced" || saved === "full") return saved;
  } catch { /* A denied storage preference must never prevent navigation. */ }
  return "balanced";
}

type NativeCut = {
  destination: string;
  transition: ViewTransition | null;
  release: () => void;
  timer: ReturnType<typeof setTimeout>;
  committed: boolean;
};
let activeCut: NativeCut | null = null;
const publicScenes = new Set(["/", "/play", "/quick-play", "/how-to-play", "/deck", "/profile", "/shop", "/strategy", "/guides/shithead-vs-pileheads", "/deck-updates"]);

function clearCut(cut: NativeCut, skip: boolean) {
  clearTimeout(cut.timer);
  cut.release();
  if (skip) cut.transition?.skipTransition();
  if (activeCut === cut) {
    activeCut = null;
    delete document.documentElement.dataset.sceneCut;
  }
}

/** Native scene cuts are opt-in for public links. Never snapshot an active game,
 * an invitation or a private/admin view. Slow routes fall back immediately to
 * the ordinary committed-route entrance instead of holding a frozen document. */
export function beginSceneNavigation(href: string, navigate: () => void): boolean {
  if (document.hidden || motionLevel() === "reduced" || typeof document.startViewTransition !== "function" ||
      typeof Promise.withResolvers !== "function" ||
      document.querySelector(".game-table-shell") ||
      document.querySelector('[aria-label="Pause scene motion"]:checked')) return false;
  const current = new URL(location.href);
  if (current.searchParams.has("room") || current.searchParams.has("match") || document.querySelector(".invite-mode")) return false;
  const from = routeKey(current.pathname);
  const target = new URL(href, location.href);
  const destination = routeKey(target.pathname);
  if (target.origin !== location.origin || target.hash || from === destination ||
      !publicScenes.has(from) || !publicScenes.has(destination) ||
      target.searchParams.has("room") || target.searchParams.has("match")) return false;

  if (activeCut) clearCut(activeCut, true);
  const {promise: committed, resolve: release} = Promise.withResolvers<void>();
  let started = false;
  const run = () => {
    if (started) return;
    started = true;
    navigate();
  };
  document.documentElement.dataset.sceneCut =
    cutFor(from, destination);
  const cut: NativeCut = {
    destination, transition: null, release, committed: false,
    timer: setTimeout(() => {
      if (activeCut !== cut || cut.committed) return;
      clearCut(cut, true);
      // The callback normally already ran. If the browser did not start it,
      // still complete this navigation exactly once.
      run();
    }, snapshotBudget),
  };
  activeCut = cut;
  try {
    cut.transition = document.startViewTransition(() => {
      if (activeCut !== cut) return;
      run();
      return committed;
    });
    void cut.transition.ready.catch(() => {
      // A duplicate name, interrupted browser snapshot or unsupported effect
      // must still reveal the already committed destination.
      if (activeCut === cut && cut.committed) {
        clearCut(cut, true);
        window.dispatchEvent(new Event("pileheads:scene-fallback"));
      }
    });
    void cut.transition.updateCallbackDone.catch(() => {});
    void cut.transition.finished.then(
      () => clearCut(cut, false), () => clearCut(cut, false),
    );
  } catch {
    clearCut(cut, true);
    run();
  }
  return true;
}

function completeSceneNavigation(pathname: string): boolean {
  const cut = activeCut;
  if (!cut || cut.destination !== pathname) return false;
  if (document.querySelector(".game-table-shell, .invite-mode")) {
    clearCut(cut, true);
    return false;
  }
  cut.committed = true;
  clearTimeout(cut.timer);
  cut.release();
  return true;
}

function mainElement() {
  return document.querySelector<HTMLElement>("main");
}

function logoElement(main: HTMLElement | null) {
  return main?.querySelector<HTMLImageElement>("[data-scene-logo]") ?? main?.querySelector<HTMLImageElement>(logoSelector) ?? document.querySelector<HTMLImageElement>(logoSelector);
}

function visibleRect(element: Element | null): DOMRect | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 &&
    rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth ? rect : null;
}

/**
 * Presentation-only navigation and scene choreography.
 * Native cuts are explicitly scoped to public links; no game action is intercepted.
 * Existing move/deal/result animations retain ownership of card movement.
 */
export default function SceneMotion() {
  const pathname = routeKey(usePathname() || "/");

  useLayoutEffect(() => {
    const fromPath = previousPath;
    const routeChanged = fromPath !== null && fromPath !== pathname;
    const direction = cutFor(fromPath ?? pathname, pathname);
    previousPath = pathname;
    const origin = pendingLogo;
    pendingLogo = null;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const running = new Set<Animation>();
    const revealedPanels = new WeakSet<Element>();
    let main = mainElement();
    let scene = main?.classList.contains("game-table-shell") ? "table" : "lobby";
    let mainObserver: MutationObserver | undefined;
    let sceneAccent: HTMLElement | null = null;
    let parentObserver: MutationObserver | undefined;
    let ambientObserver: IntersectionObserver | undefined;
    const stage = main?.querySelector<HTMLElement>('[data-testid="pile-city-stage"]');
    let stageVisible = true;
    let level = motionLevel();
    function syncAmbient() {
      if (stage) stage.dataset.sceneAmbient = stageVisible && !document.hidden ? "active" : "paused";
    }

    function cancelAnimations() {
      for (const animation of running) animation.cancel();
      running.clear();
      sceneAccent?.remove();
      sceneAccent = null;
    }

    function syncPreference() {
      level = motionLevel();
      if (document.documentElement.dataset.pileheadsMotion !== level) {
        document.documentElement.dataset.pileheadsMotion = level;
      }
      if (level === "reduced") {
        cancelAnimations();
        if (activeCut) { activeCut.transition?.skipTransition(); activeCut.release(); }
      }
      return level;
    }

    function animate(
      element: Element | null,
      kind: string,
      keyframes: Keyframe[],
      duration: number,
      delay = 0,
      easing = settle,
    ) {
      if (document.hidden || level === "reduced" || !element || !element.isConnected ||
          typeof element.animate !== "function") return;
      try {
        const animation = element.animate(keyframes, {
          duration: Math.round(duration * (level === "full" ? 1.2 : 1)),
          delay,
          easing,
          fill: delay ? "backwards" : "none",
        });
        animation.id = animationPrefix + kind;
        running.add(animation);
        // Cancellation is normal during rapid navigation or preference changes.
        void animation.finished.then(
          () => { running.delete(animation); },
          () => { running.delete(animation); },
        );
      } catch { /* Unsupported animation features degrade to ordinary rendering. */ }
    }

    function lift(element: Element | null, kind: string, distance: number, duration: number, delay = 0) {
      if (!element || !visibleRect(element)) return;
      // Additive motion preserves the element's authored transforms, including
      // centered overlays and the angled illustrated cards in the homepage.
      animate(element, kind, [
        { transform: "translateY(" + distance + "px)", composite: "add" },
        { transform: "translateY(0px)", composite: "add" },
      ], duration, delay);
    }

    function reveal(element: Element | null, kind: string, from: number, duration: number, delay = 0) {
      if (!element || !visibleRect(element)) return;
      const opacity = Number(window.getComputedStyle(element).opacity);
      if (!Number.isFinite(opacity) || opacity <= 0) return;
      animate(element, kind, [{ opacity: opacity * from }, { opacity }], duration, delay);
    }

    function animateLogo(before: DOMRect | null) {
      const logo = logoElement(main);
      const after = visibleRect(logo);
      if (!before || !after) return;
      const x = before.left - after.left;
      const y = before.top - after.top;
      const sx = before.width / after.width;
      const sy = before.height / after.height;
      // Do not fly across restored scroll positions or radically different layouts.
      if (Math.abs(x) > 180 || Math.abs(y) > 100 || sx < .55 || sx > 1.8 || sy < .55 || sy > 1.8) return;
      if (Math.abs(x) + Math.abs(y) < 3 && Math.abs(sx - 1) + Math.abs(sy - 1) < .035) return;
      animate(logo, "brand", [
        { transformOrigin: "0 0", transform: "translate(" + x + "px," + y + "px) scale(" + sx + "," + sy + ")", composite: "add" },
        { transformOrigin: "0 0", transform: "none", composite: "add" },
      ], 280);
    }

    // Only decorative layers travel in depth. Controls stay in their real layout.
    function depth(element: Element | null, kind: string, y: number, scale: number, duration: number, delay = 0, x = 0) {
      if (!element || !visibleRect(element)) return;
      animate(element, kind, [
        { transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")", composite: "add" },
        { transform: "translate(0px,0px) scale(1)", composite: "add" },
      ], duration, delay, cameraEase);
    }

    // A short, edge-lit camera passage joins local game states without
    // snapshotting a private hand or blocking input. The center stays open.
    function scenePassage(kind: "table" | "lobby") {
      if (!main || document.hidden || level === "reduced") return;
      sceneAccent?.remove();
      const accent = document.createElement("div");
      accent.className = "pileheads-scene-passage";
      accent.dataset.passage = kind;
      accent.setAttribute("aria-hidden", "true");
      document.body.appendChild(accent);
      sceneAccent = accent;
      if (typeof accent.animate !== "function") { accent.remove(); sceneAccent = null; return; }
      try {
        const a = accent.animate([
          {opacity:0,transform:kind === "table" ? "scale(1.16)" : "scale(.96)"},
          {opacity:.85,offset:.20},
          {opacity:.34,offset:.55},
          {opacity:0,transform:kind === "table" ? "scale(1)" : "scale(1.12)"}
        ], {duration:level==="full"?460:390,easing:cameraEase});
        a.id=animationPrefix+"scene-passage-"+kind;
        running.add(a);
        const done=()=>{running.delete(a);accent.remove();if(sceneAccent===accent)sceneAccent=null;};
        void a.finished.then(done,done);
      } catch {accent.remove();sceneAccent=null;}
    }

    function entrance() {
      if (!main || document.hidden || level === "reduced") return;
      if (main.classList.contains("game-table-shell")) {
        enterTable();
        return;
      }
      const heading = main.querySelector("h1");
      lift(heading, "route-title", direction === "return" ? -12 : 18, 360);
      reveal(heading, "route-title-ink", .36, 300);
      const paused = main.querySelector('[aria-label="Pause scene motion"]:checked');
      if (!paused) {
        const environment = main.querySelector("[data-scene-layer='environment']");
        const characters = main.querySelector("[data-scene-layer='characters'], .game-room-mode-art, .lobby-art, [class*='heroArt'], [class*='heroComposition']");
        if (environment) depth(environment, "camera-environment", 0, 1.055, 440);
        depth(characters, "route-art", direction === "return" ? -8 : 18, .965, 420, 12);
        reveal(characters, "route-art-ink", .35, 360, 12);
        main.querySelectorAll(".game-room-mode-art").forEach((art,index)=>{
          if (art === characters) return;
          depth(art,"lobby-ticket-art",18,.87,400,30+index*42,12);
          reveal(art,"lobby-ticket-ink",.25,300,30+index*42);
        });
        main.querySelectorAll(".lobby-art .lobby-card").forEach((card, index) => {
          depth(card, "lobby-card", 10 + index * 3, .92, 350, index * 25, (index - 1) * 8);
        });
      }
      const optionTitle = main.querySelector(".entry-options > h2");
      if (optionTitle !== heading) lift(optionTitle, "route-options", 8, 260, 20);
      main.querySelectorAll(".entry-options > .mode-card").forEach((panel, index) => {
        if (index < 3) reveal(panel, "route-choice", .88, 240, 20 + index * 22);
      });
      // These are static illustrations, not live game cards.
      if (direction === "deck") {
        main.querySelectorAll(".public-deck .public-card").forEach((card, index) => {
          if (index < 8) depth(card, "deck-unfan", 16, .94, 340, Math.min(index, 5) * 24, (index % 3 - 1) * 10);
        });
      }
      if (direction === "paper") {
        depth(main.querySelector(".universe-rules-chef"), "rule-illustration", 12, .96, 330, 15, 12);
      }
    }

    function enterTable() {
      if (!main) return;
      // The real table and its controls never move, fade out, or wait for motion.
      // Only decorative layers settle towards the viewer.
      lift(main.querySelector(".game-meta h1"), "table-title", 6, 220);
      const felt = main.querySelector(".table-texture");
      const engraving = main.querySelector(".arena-engraving");
      const wood = main.querySelector(".arena-wood");
      const stageLight = main.querySelector(".arena-stage-light");
      // Preserve the acceptance contract without dimming the interactive board.
      scenePassage("table");
      reveal(felt ?? engraving ?? wood, "table-reveal", .22, 400);
      depth(felt, "table-felt", 0, 1.045, 460);
      reveal(engraving, "table-ink", .08, 430, 20);
      reveal(wood, "table-rim", .35, 380);
      reveal(stageLight, "table-light", .12, 420, 20);
    }

    function revealPanel(panel: Element) {
      if (revealedPanels.has(panel)) return;
      revealedPanels.add(panel);
      // Never move the dialog hit targets under a finger.
      reveal(panel, "panel", .86, 160);
    }

    function updateScene() {
      if (!main) return;
      const next = main.classList.contains("game-table-shell") ? "table" : "lobby";
      if (next !== scene) {
        if (activeCut) clearCut(activeCut, true);
        scene = next;
        cancelAnimations();
        if (scene === "table") enterTable();
        else { scenePassage("lobby"); entrance(); }
      }
    }

    function observeGame() {
      if (!main || pathname !== "/play") return;
      mainObserver?.disconnect();
      // GameTable's lobby and active game share a main element. Observe only its
      // class and direct children, not per-card, turn, timer or reaction updates.
      mainObserver = new MutationObserver(records => {
        updateScene();
        for (const record of records) {
          if (record.type !== "childList") continue;
          for (const node of record.addedNodes) {
            if (!(node instanceof Element)) continue;
            if (node.matches(panelSelector)) revealPanel(node);
            for (const panel of node.querySelectorAll(panelSelector)) revealPanel(panel);
          }
        }
      });
      mainObserver.observe(main, { attributes: true, attributeFilter: ["class"], childList: true });
    }

    function refreshMain() {
      const next = mainElement();
      if (!next || next === main) return;
      const priorScene = scene;
      main = next;
      scene = next.classList.contains("game-table-shell") ? "table" : "lobby";
      observeGame();
      if (scene !== priorScene) {
        if (activeCut) clearCut(activeCut, true);
        cancelAnimations();
        if (scene === "table") enterTable();
        else { scenePassage("lobby"); entrance(); }
      }
    }

    function rememberLogo(event: MouseEvent) {
      // A user interacting with the incoming scene can dismiss the snapshot
      // immediately, before any input handler changes the live view.
      if (activeCut?.committed) clearCut(activeCut, true);
      cancelAnimations();
      if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey || motionLevel() === "reduced") return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") ||
          (link.target && link.target !== "_self")) return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin || routeKey(target.pathname) === pathname) return;
      const rect = visibleRect(logoElement(main));
      if (rect) pendingLogo = { destination: routeKey(target.pathname), rect, capturedAt: performance.now() };
    }

    function onPreferenceChange(event: Event) {
      if (event.target instanceof HTMLSelectElement &&
          event.target.getAttribute("aria-label") === "Motion and effects") {
        // Honor the selection even when the browser denies persistent storage.
        const value = event.target.value;
        if (value === "reduced" || value === "balanced" || value === "full") {
          sessionPreference = value;
          syncPreference();
        }
      }
    }

    function skipNativeIfReduced(event: Event) {
      if (motionLevel() !== "reduced") return;
      (event as Event & { viewTransition?: { skipTransition: () => void } })
        .viewTransition?.skipTransition();
    }

    syncPreference();
    if (routeChanged) {
      const native = completeSceneNavigation(pathname);
      if (!native && publicScenes.has(pathname)) {
        entrance();
        if (origin && origin.destination === pathname && performance.now() - origin.capturedAt < 2000) {
          animateLogo(origin.rect);
        }
      }
    }
    // The title-screen ambient loops are independent of route entrances.
    // Suspend their work when no one can see the illustrated stage.
    if (stage) {
      if (typeof IntersectionObserver !== "undefined") {
        ambientObserver = new IntersectionObserver(([entry]) => {
          stageVisible = entry.isIntersecting;
          syncAmbient();
        }, { threshold: 0 });
        ambientObserver.observe(stage);
      }
      syncAmbient();
    }
    function onVisibilityChange() {
      document.documentElement.dataset.pileheadsDocument=document.hidden?"hidden":"visible";
      syncAmbient();
      if (!document.hidden) return;
      cancelAnimations();
      if (activeCut?.committed) clearCut(activeCut, true);
      else if (activeCut) {
        // Skip the visual effect but preserve the pending navigation callback.
        activeCut.transition?.skipTransition();
        activeCut.release();
      }
    }
    document.documentElement.dataset.pileheadsDocument=document.hidden?"hidden":"visible";
    document.addEventListener("visibilitychange", onVisibilityChange);
    // A cold load remains entirely static for first paint/LCP.
    observeGame();
    if (pathname === "/play" && main?.parentElement) {
      parentObserver = new MutationObserver(refreshMain);
      parentObserver.observe(main.parentElement, { childList: true });
    }
    const onFallback=()=>{ if (publicScenes.has(pathname)) entrance(); };
    window.addEventListener("pileheads:scene-fallback",onFallback);
    document.addEventListener("click", rememberLogo, true);
    document.addEventListener("change", onPreferenceChange, true);
    media.addEventListener("change", syncPreference);
    function onStorage(event: StorageEvent) {
      if (event.key === preferenceKey || event.key === null) {
        sessionPreference = null;
        syncPreference();
      }
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageswap", skipNativeIfReduced);
    function onHistory() { if (activeCut) clearCut(activeCut, true); }
    window.addEventListener("popstate", onHistory);
    function onInteraction() {
      if (activeCut?.committed) clearCut(activeCut, true);
      cancelAnimations();
    }
    document.addEventListener("keydown", onInteraction, true);
    document.addEventListener("pointerdown", onInteraction, true);
    document.addEventListener("wheel", onInteraction, { capture: true, passive: true });

    return () => {
      mainObserver?.disconnect();
      parentObserver?.disconnect();
      ambientObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cancelAnimations();
      window.removeEventListener("pileheads:scene-fallback",onFallback);
      document.removeEventListener("click", rememberLogo, true);
      document.removeEventListener("change", onPreferenceChange, true);
      media.removeEventListener("change", syncPreference);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageswap", skipNativeIfReduced);
      window.removeEventListener("popstate", onHistory);
      document.removeEventListener("keydown", onInteraction, true);
      document.removeEventListener("pointerdown", onInteraction, true);
      document.removeEventListener("wheel", onInteraction, true);
    };
  }, [pathname]);

  return null;
}
