"use client";

/**
 * Animate the ACTUAL committed card at its final DOM position.
 *
 * No speculative moves, replayed history, hidden-card faces or overlay copies:
 * the engine/server commits first; the destination card then travels from the
 * previously measured source rect. New moves immediately cancel old flights.
 */
import { useLayoutEffect, useRef } from "react";
import type { Card, Event } from "../lib/engine";
import type { MotionLevel } from "../components/move-theater";

type Point = { x: number; y: number };
type Snapshot = {
  gameKey: string;
  move: number;
  pileIds: Set<number>;
  handIds: Set<number>;
  stock: Point | null;
  sources: Map<number, Point>;
  opponents: Map<number, Point>;
  opponentBacks: Map<number, number>;
};

function midpoint(element: Element | null): Point | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function capture(table: HTMLElement, gameKey: string, move: number, pile: Card[]): Snapshot {
  const sources = new Map<number, Point>();
  const handIds = new Set<number>();
  const opponents = new Map<number, Point>();
  const opponentBacks = new Map<number, number>();
  for (const node of table.querySelectorAll<HTMLElement>(
    ".player-hand .playing-card[data-card-id], " +
    ".faceup-row .playing-card[data-card-id], " +
    ".opponent-up [data-card-id]"
  )) {
    const id = Number(node.dataset.cardId);
    const point = midpoint(node);
    if (Number.isSafeInteger(id) && point) {
      sources.set(id, point);
      if (node.closest(".player-hand")) handIds.add(id);
    }
  }
  for (const seat of table.querySelectorAll<HTMLElement>(".opponent-seat[data-seat]")) {
    const id = Number(seat.dataset.seat);
    const point = midpoint(seat.querySelector(".opponent-card-stack")) || midpoint(seat);
    if (Number.isSafeInteger(id) && point) {
      opponents.set(id, point);
      opponentBacks.set(id, seat.querySelectorAll('.opponent-card-stack .hand-back').length);
    }
  }
  const stock = midpoint(table.querySelector(".pile-zone:not(.is-main) .pile-slot .playing-card.is-back"));
  return { gameKey, move, pileIds: new Set(pile.map(card => card.id)),
    handIds, stock, sources, opponents, opponentBacks };
}

export function useCommittedCardTravel({
  gameKey, moveNo, phase, pile, event, me, motionLevel
}: {
  gameKey: string;
  moveNo: number;
  phase: string;
  pile: Card[];
  event?: Event;
  me: number;
  motionLevel: MotionLevel;
}) {
  const previous = useRef<Snapshot | null>(null);
  const running = useRef<Animation[]>([]);
  function settle() {
    for(const animation of running.current) animation.cancel();
    running.current=[];
  }

  // Deliberately capture after *every* React render. Sorting, selecting and
  // responsive layout changes can change source positions without a move.
  useLayoutEffect(() => {
    const table = document.querySelector<HTMLElement>(".tabletop");
    if (!table) {
      previous.current = null;
      return;
    }
    const before = previous.current;
    // Settle before measuring a new authoritative move, otherwise an in-flight
    // card can leave its visual offset in the next source/destination snapshot.
    if (before && (before.gameKey !== gameKey || before.move !== moveNo)) settle();
    const next = capture(table, gameKey, moveNo, pile);
    previous.current = next;

    // A single newer authoritative move wins. Never animate room hydration,
    // snapshots that skip moves, replay, setup swaps, or post-game screens.
    if (!before || (before.gameKey === gameKey && before.move === moveNo)) return;
    if (before.gameKey !== gameKey) return;

    if (before.move + 1 !== moveNo || !["play", "over"].includes(phase) ||
        !event || event.move !== moveNo) return;
    if (motionLevel === "reduced" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.visibilityState === "hidden") return;

    const actuallyPlaced = ["play", "followup", "slam"].includes(event.type) &&
      event.source !== "down" && !event.burned && event.action !== "dump";
    const arrived = actuallyPlaced ? Array.from(table.querySelectorAll<HTMLElement>(
      ".pile-slot.played .pile-layer .playing-card[data-card-id]"
    )).filter(node => {
      const id = Number(node.dataset.cardId);
      return Number.isSafeInteger(id) && !before.pileIds.has(id);
    }) : [];
    // Only cards actually present in the committed pile may fly. They are
    // already rendered in their final state; no second face is ever created.
    const limit = Math.min(Math.max(event.count ?? 1, 0), arrived.length, 4);
    let landing=0;
    const placements=arrived.slice(0,limit).map(node=>({
      node, from:before.sources.get(Number(node.dataset.cardId)) ||
        (event.seat !== me ? before.opponents.get(event.seat) : null),
      to:midpoint(node)
    }));
    for (const [i,{node,from,to}] of placements.entries()) {
      if (!from || !to) continue;
      const dx = from.x - to.x, dy = from.y - to.y;
      if (Math.hypot(dx, dy) < 12) continue;
      // Stable testing evidence on the real pile card, never an extra DOM face.
      if (typeof node.animate !== "function") continue;
      node.dataset.arrivalMotion = String(moveNo);
      const bank=Math.max(-8,Math.min(8,dx/45));
      const arc=Math.min(24,Math.hypot(dx,dy)*.09);
      // A rival's card is news, so it travels a little slower than your own.
      const duration=Math.round(Math.max(190,Math.min(300,160+Math.hypot(dx,dy)*.26))*(motionLevel==="full"?1.2:1)*(event.seat===me?1:1.35));
      landing=Math.max(landing,i*18+duration*.8);
      const animation = node.animate([
        { translate: `${dx}px ${dy}px`, rotate: `${bank}deg`, scale:".96",
          opacity: .88, offset: 0 },
        { translate: `${dx*.35}px ${dy*.35-arc}px`,rotate:`${bank*.45}deg`,scale:"1.025",opacity:1,offset:.52 },
        { translate: "0px 2px", rotate: "-1deg", scale:"1.02",opacity:1,offset:.84 },
        { translate: "0px 0px",rotate:"0deg",scale:"1",opacity:1,offset:1 }
      ], {
        duration, delay: i * 18,
        easing: "cubic-bezier(.2,.72,.24,1)",
        fill: "both"
      });
      animation.onfinish = () => animation.cancel();
      running.current.push(animation);
    }

    // The table answers the card: one short press of the pile as it lands.
    const slot=landing?table.querySelector<HTMLElement>(".pile-slot.played"):null;
    if(slot&&typeof slot.animate==="function"){
      const press=slot.animate([
        {scale:"1",translate:"0px 0px"},{scale:"1.05 .97",translate:"0px 3px",offset:.35},{scale:"1",translate:"0px 0px"}
      ],{duration:190,delay:landing,easing:"ease-out"});
      press.onfinish=()=>press.cancel();
      running.current.push(press);
    }

    // Collected cards belong to the same transfer as the travelling stack.
    // The real cards stay in place and interactive; they only become visible
    // as the stack reaches the hand, then fan out from where it landed.
    const collected=(event.type==="take"||event.type==="blind-fail")?event.seat===me:
      (event.action==="dump"||event.type==="counter-dump")&&event.target===me;
    if(collected){
      const area=midpoint(table.querySelector(".hand-stage"));
      const added=area?Array.from(table.querySelectorAll<HTMLElement>(".player-hand .playing-card[data-card-id]"))
        .filter(node=>!before.handIds.has(Number(node.dataset.cardId))).map(node=>({node,to:midpoint(node)})):[];
      const arrival=event.type==="blind-fail"?1030:event.erodedCount?620:event.type==="take"?330:500;
      const step=Math.min(34,320/Math.max(1,added.length));
      for(const [i,{node,to}] of added.entries()){
        if(!area||!to||typeof node.animate!=="function")continue;
        node.dataset.collectMotion=String(moveNo);
        const animation=node.animate([
          {translate:`${area.x-to.x}px ${area.y-to.y}px`,scale:".7",opacity:0,offset:0},
          {opacity:1,offset:.3},
          {translate:"0px -3px",scale:"1.03",opacity:1,offset:.8},
          {translate:"0px 0px",scale:"1",opacity:1,offset:1}
        ],{duration:260,delay:arrival+i*step,easing:"cubic-bezier(.19,.8,.24,1)",fill:"both"});
        animation.onfinish=()=>animation.cancel();
        running.current.push(animation);
      }
    }

    // Draw-to-three is a genuine physical card transfer too. Animate the
    // *recipient's own* newly drawn hand cards from the previous draw stock,
    // never reveal a remote player's hidden cards and never duplicate a face.
    if (event.seat === me && (event.drawnCount ?? 0) > 0 && before.stock) {
      const drawn = Array.from(table.querySelectorAll<HTMLElement>(
        ".player-hand .playing-card[data-card-id]"
      )).filter(node => {
        const id = Number(node.dataset.cardId);
        return Number.isSafeInteger(id) && !before.handIds.has(id);
      });
      const count = Math.min(event.drawnCount ?? 0, drawn.length, 3);
      const placements=drawn.slice(0,count).map(node=>({node,to:midpoint(node)}));
      for (const [i,{node,to}] of placements.entries()) {
        if (!to) continue;
        const dx = before.stock.x - to.x;
        const dy = before.stock.y - to.y;
        if (Math.hypot(dx, dy) < 12) continue;
        // Animate only the artwork. The real button is already at its
        // destination, including when a newly drawn card is eligible for SNAP.
        const art=node.querySelector<HTMLElement>(".card-art");
        if (!art || typeof art.animate !== "function") continue;
        node.dataset.drawMotion = String(moveNo);
        // No blank card waits at the destination while its artwork is in flight.
        const flight=motionLevel === "full" ? 320 : 230;
        const frame = node.animate([{backgroundColor:"transparent",boxShadow:"none"},{backgroundColor:"transparent",boxShadow:"none"}],
          {duration:flight*.8,delay:i*24,fill:"backwards"});
        frame.onfinish = () => frame.cancel();
        running.current.push(frame);
        const animation = art.animate([
          { translate:`${dx}px ${dy}px`,rotate:"-6deg",scale:".84",opacity:.5,offset:0 },
          { translate:"0px -2px",rotate:"1deg",scale:"1.025",opacity:1,offset:.8 },
          { translate:"0px 0px",rotate:"0deg",scale:"1",opacity:1,offset:1 }
        ], {
          duration: flight,
          delay: i * 24,
          easing: "cubic-bezier(.19,.8,.24,1)",
          fill: "both"
        });
        animation.onfinish = () => animation.cancel();
        running.current.push(animation);
      }
    }
    // Remote refills use only existing anonymous backs, and only when the
    // visible stack actually grew. A capped stack may not have a new back.
    // Never reveal a private face or manufacture extra cards.
    if(event.seat!==me && (event.drawnCount??0)>0 && before.stock){
      const stock=before.stock;
      const seat=table.querySelector<HTMLElement>('.opponent-seat[data-seat="'+event.seat+'"]');
      const backs=Array.from(seat?.querySelectorAll<HTMLElement>(".opponent-card-stack .hand-back")??[]);
      const previousBackCount=before.opponentBacks.get(event.seat);
      if(previousBackCount!==undefined){
        const newBacks=backs.slice(previousBackCount,previousBackCount+Math.min(event.drawnCount??0,3));
        const placements=newBacks.map(node=>({node,to:midpoint(node)}));
        for(const [i,{node,to}] of placements.entries()){
          if(!to||typeof node.animate!=="function")continue;
          const dx=stock.x-to.x,dy=stock.y-to.y;
          if(Math.hypot(dx,dy)<12)continue;
          const animation=node.animate([
            {translate:dx+"px "+dy+"px",scale:".8",opacity:.45},
            {translate:"0px 0px",scale:"1",opacity:1}
          ],{duration:motionLevel==="full"?300:220,delay:i*20,easing:"cubic-bezier(.19,.8,.24,1)",fill:"both"});
          animation.onfinish=()=>animation.cancel();
          running.current.push(animation);
        }
      }
    }
  });

  useLayoutEffect(() => {
    // Fixed screen coordinates are not valid after a viewport change.
    // Do not cancel on document scroll: mobile interactions can scroll the
    // page while a legitimate committed move is settling.
    const invalidate = () => {
      settle();
      previous.current = null;
    };
    const backgrounded = () => {
      if (document.visibilityState === "hidden") invalidate();
    };
    window.addEventListener("resize", invalidate);
    window.visualViewport?.addEventListener("resize", invalidate);
    document.addEventListener("visibilitychange", backgrounded);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => { if (media.matches) invalidate(); };
    media.addEventListener("change", preference);
    // Input settles presentation, never delays the action or moves its hitbox.
    document.addEventListener("pointerdown",settle,true);
    document.addEventListener("keydown",settle,true);
    return () => {
      document.removeEventListener("pointerdown",settle,true);
      document.removeEventListener("keydown",settle,true);
      window.removeEventListener("resize", invalidate);
      window.visualViewport?.removeEventListener("resize", invalidate);
      document.removeEventListener("visibilitychange", backgrounded);
      media.removeEventListener("change", preference);
      invalidate();
    };
  }, []);

  useLayoutEffect(() => {
    if (motionLevel === "reduced" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle();
    }
  }, [motionLevel]);
}
