"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

type MotionLevel = "reduced" | "balanced" | "full";
type LogoOrigin = { destination: string; rect: DOMRect; capturedAt: number };

const preferenceKey = "stack-motion-level-v1";
const logoSelector = "[data-scene-logo], .pileheads-masthead .stack-site-brand img, .game-header .stack-site-brand img";
const panelSelector = ".game-modal, .react-pile-panel";
const settle = "cubic-bezier(.16, 1, .3, 1)";
const animationPrefix = "pileheads-scene:";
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
  if (motionLevel() === "reduced" || typeof document.startViewTransition !== "function" ||
      document.querySelector(".game-table-shell") ||
      document.querySelector('[aria-label="Pause scene motion"]:checked')) return false;
  const from = routeKey(location.pathname);
  const target = new URL(href, location.href);
  const destination = routeKey(target.pathname);
  if (target.origin !== location.origin || target.hash || from === destination ||
      !publicScenes.has(from) || !publicScenes.has(destination) ||
      target.searchParams.has("room") || target.searchParams.has("match")) return false;

  if (activeCut) clearCut(activeCut, true);
  let release = () => {};
  const committed = new Promise<void>(resolve => { release = resolve; });
  let started = false;
  const run = () => {
    if (started) return;
    started = true;
    navigate();
  };
  document.documentElement.dataset.sceneCut =
    destination === "/" ? "return" : destination === "/play" ? "table" : "chapter";
  const cut: NativeCut = {
    destination, transition: null, release, committed: false,
    timer: setTimeout(() => {
      if (activeCut !== cut || cut.committed) return;
      clearCut(cut, true);
      // The callback normally already ran. If the browser did not start it,
      // still complete this navigation exactly once.
      run();
    }, 220),
  };
  activeCut = cut;
  try {
    cut.transition = document.startViewTransition(() => {
      if (activeCut !== cut) return;
      run();
      return committed;
    });
    void cut.transition.ready.catch(() => {});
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
  cut.committed = true;
  clearTimeout(cut.timer);
  cut.release();
  return true;
}

function mainElement() {
  return document.querySelector<HTMLElement>("main");
}

function logoElement(main: HTMLElement | null) {
  return main?.querySelector<HTMLImageElement>("[data-scene-logo]") ?? main?.querySelector<HTMLImageElement>(logoSelector) ?? null;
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
    const routeChanged = previousPath !== null && previousPath !== pathname;
    previousPath = pathname;
    const origin = pendingLogo;
    pendingLogo = null;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const running = new Set<Animation>();
    const revealedPanels = new WeakSet<Element>();
    let main = mainElement();
    let scene = main?.classList.contains("game-table-shell") ? "table" : "lobby";
    let mainObserver: MutationObserver | undefined;
    let parentObserver: MutationObserver | undefined;
    let ambientObserver: IntersectionObserver | undefined;
    const stage = main?.querySelector<HTMLElement>('[data-testid="pile-city-stage"]');
    let stageVisible = true;
    function syncAmbient() {
      if (stage) stage.dataset.sceneAmbient = stageVisible && !document.hidden ? "active" : "paused";
    }

    function cancelAnimations() {
      for (const animation of running) animation.cancel();
      running.clear();
    }

    function syncPreference() {
      const level = motionLevel();
      document.documentElement.dataset.pileheadsMotion = level;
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
    ) {
      if (!element || !element.isConnected || typeof element.animate !== "function") return;
      const level = syncPreference();
      if (level === "reduced") return;
      try {
        const animation = element.animate(keyframes, {
          duration: Math.round(duration * (level === "full" ? 1.2 : 1)),
          delay,
          easing: settle,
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

    function entrance() {
      if (!main || syncPreference() === "reduced") return;
      if (main.classList.contains("game-table-shell")) {
        enterTable();
        return;
      }
      // The title and art move independently; the world/background stays put.
      const heading = main.querySelector("h1");
      lift(heading, "route-title", 22, 380);
      reveal(heading, "route-title-ink", .65, 280);
      const description = heading?.parentElement?.querySelector("p");
      if (description) lift(description, "route-description", 7, 280, 24);
      // Leave the Pile City environment stationary; settle its foreground.
      const artGroup = main.querySelector(
        "[data-scene-layer='characters'], .lobby-art, [class*='heroArt'], [class*='heroComposition']",
      );
      if (!main.querySelector('[aria-label="Pause scene motion"]:checked')) {
        lift(artGroup, "route-art", 21, 440, 36);
        reveal(artGroup, "route-art-ink", .78, 340, 36);
      }
      const optionTitle = main.querySelector(".entry-options > h2");
      if (optionTitle !== heading) lift(optionTitle, "route-options", 8, 260, 25);
      // Choice cards are already actionable: ink reveal only, no hitbox movement.
      main.querySelectorAll(".entry-options > .mode-card").forEach((panel, index) => {
        if (index < 3) reveal(panel, "route-choice", .90, 240, 24 + index * 24);
      });
    }

    function enterTable() {
      if (!main) return;
      lift(main.querySelector(".game-meta h1"), "table-title", 8, 240);
      // Opacity only: never change table or card hit geometry during a deal.
      reveal(main.querySelector(".tabletop"), "table-reveal", .74, 320);
      // Printed wood and felt layers arrive independently; never move hitboxes.
      reveal(main.querySelector(".table-texture"), "table-felt", .3, 380);
      reveal(main.querySelector(".arena-engraving, .arena-wood"), "table-ink", .15, 440);
    }

    function revealPanel(panel: Element) {
      if (revealedPanels.has(panel)) return;
      revealedPanels.add(panel);
      lift(panel, "panel", 14, 260);
      reveal(panel, "panel-ink", .76, 220);
    }

    function updateScene() {
      if (!main) return;
      const next = main.classList.contains("game-table-shell") ? "table" : "lobby";
      if (next !== scene) {
        if (activeCut) clearCut(activeCut, true);
        scene = next;
        cancelAnimations();
        if (scene === "table") enterTable();
        else entrance();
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
        else entrance();
      }
    }

    function rememberLogo(event: MouseEvent) {
      // A user interacting with the incoming scene can dismiss the snapshot
      // immediately, before any input handler changes the live view.
      if (activeCut?.committed) clearCut(activeCut, true);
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
      if (!native) {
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
      document.addEventListener("visibilitychange", syncAmbient);
      syncAmbient();
    }
    // A cold load remains entirely static for first paint/LCP.
    observeGame();
    if (pathname === "/play" && main?.parentElement) {
      parentObserver = new MutationObserver(refreshMain);
      parentObserver.observe(main.parentElement, { childList: true });
    }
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
    function onKey() { if (activeCut?.committed) clearCut(activeCut, true); }
    document.addEventListener("keydown", onKey, true);

    return () => {
      mainObserver?.disconnect();
      parentObserver?.disconnect();
      ambientObserver?.disconnect();
      document.removeEventListener("visibilitychange", syncAmbient);
      cancelAnimations();
      document.removeEventListener("click", rememberLogo, true);
      document.removeEventListener("change", onPreferenceChange, true);
      media.removeEventListener("change", syncPreference);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageswap", skipNativeIfReduced);
      window.removeEventListener("popstate", onHistory);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [pathname]);

  return null;
}
