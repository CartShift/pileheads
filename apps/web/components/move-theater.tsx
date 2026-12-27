"use client";

/**
 * STACK tabletop presentation, never gameplay authority.
 * The latest committed move starts a cue; a real DUMP reply can finish the
 * outbound flight before playing its return. Every card is already
 * rendered in its real authoritative destination, so this layer uses an opaque
 * silhouette for transfers and never duplicates the face of a played card.
 */
import { useContext, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { Event } from "../lib/engine";
import { CardRuleSetContext } from "./card-view";
import type { BlindReveal } from "../lib/room";

const {characterQuip}=require("../lib/card-personality.cjs") as {characterQuip:(kind:string,label:string)=>string|null};
type Point = { x: number; y: number };
type Bounds = Point & { width: number; height: number };
type Kind = "burn" | "dump" | "pickup" | "reject" | "reset" | "ghost" |
  "under" | "skip" | "snap" | "slam" | "combo";
export type MotionLevel = "balanced" | "full" | "reduced";
type Cue = {
  kind: Kind; label: string; symbol: string; duration: number;
  actor: number; recipient: number | null; skippedSeats: number[];
  ruleEffect: "opened" | "kept" | null;
  destination: "ashes" | "hand" | null; transferCount: number | null;
  hasTransfer: boolean; erodedCount: number; move: number; reveal: boolean;
  burnFace: BlindReveal["card"] | null;
};
type Cursor = { key: string; move: number };
const Motion = require("../lib/motion-core.cjs") as {
  presentationMs: (cue: Cue) => number;
  dumpSequenceEvents: (previous: Cursor, input: {gameKey: string; moveNo: number; phase: string; events: Event[]; visible: boolean}) => Event[];
  isDumpReturn: (out: Event, back: Event) => boolean;
  fromCommittedEvent: (event: Event) => Cue | null;
  advanceCursor: (
    previous: Cursor,
    input: { gameKey: string; moveNo: number; phase: string; events: Event[]; visible: boolean; ruleSet: 'original' | 'under-five' }
  ) => { cursor: Cursor; cue: Cue | null; clear: boolean };
};
type Scene = {
  key: string; move: number; kind: Kind; label: string; symbol: string; counter: boolean;
  detail: string; duration: number;
  at: Point; from: Point; to: Point | null; target: Point | null;
  erodedTo: Point | null; erodedCount: number;
  count: number; reveal: BlindReveal["card"] | null;
  ashes: Point | null;
  recipientName: string | null;
  skipped: {seat: number; at: Bounds}[];
  ruleEffect: Cue["ruleEffect"];
  ruleMarker: Bounds | null;
  burnFace: BlindReveal["card"] | null;
  playedFrom: Point | null;
};
type Props = {
  gameKey: string; moveNo: number; phase: string; events: Event[];
  me: number; theme: "refined" | "characters" | "original"; motionLevel?: MotionLevel;
  nameForSeat: (seat: number) => string;
  blindReveal?: BlindReveal | null;
};
const ACTIONS = ["reset", "ghost", "under", "skip", "burn", "dump"];
function bounds(element: Element | null): Bounds | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height };
}
function buildScene(event: Event, cue: Cue, gameKey: string, me: number,
  nameForSeat: (seat: number) => string, blindReveal?: BlindReveal | null): Scene | null {
  const table = document.querySelector(".tabletop");
  if (!table) return null;
  const query = (selector: string) => table.querySelector(selector);
  const pile = bounds(query(".pile-slot.played"));
  if (!pile) return null;
  const ashes = bounds(query(".pile-slot.burned"));
  const seatPoint = (seat: number) => seat === me ? bounds(query(".hand-stage")) :
    bounds(query('.opponent-seat[data-seat="' + seat + '"] .opponent-card-stack')) ||
    bounds(query('.opponent-seat[data-seat="' + seat + '"]'));
  const destination = cue.destination === "ashes" ? ashes :
    cue.destination === "hand" && cue.recipient !== null ? seatPoint(cue.recipient) : null;
  const target = cue.kind === "dump" && cue.recipient !== null ? seatPoint(cue.recipient) : null;
  const skipped = [...new Set(cue.skippedSeats)].flatMap(seat => {
    const at = bounds(query(seat === me ? ".hand-stage" : '.opponent-seat[data-seat="' + seat + '"]'));
    return at ? [{seat, at}] : [];
  });
  const ruleMarker = cue.ruleEffect ? bounds(query(".pile-rule-marker")) : null;
  const count = cue.transferCount ?? 0;
  const reveal = cue.reveal && blindReveal?.move === cue.move &&
    blindReveal.seat === event.seat ? blindReveal.card : null;
  const actor = nameForSeat(event.seat);
  const detail = cue.kind === "dump" && cue.recipient !== null ?
    actor + (event.type === "counter-dump" ? " returned " : " sent ") + count + (count===1?" pile card to ":" pile cards to ") + nameForSeat(cue.recipient) :
    cue.kind === "pickup" || cue.kind === "reject" ?
    actor + " collected " + count + (count===1?" card":" cards") :
    cue.kind === "burn" || cue.kind === "slam" ||
    (cue.kind === "snap" && cue.destination === "ashes") ?
    actor + " burned the pile" :
    cue.kind === "skip" && cue.skippedSeats.length > 0 ?
    actor + " skipped " + [...new Set(cue.skippedSeats)].map(nameForSeat).join(", ") :
    cue.ruleEffect === "opened" ? actor + " played RESET. Any number can follow." :
    cue.ruleEffect === "kept" ? actor + " played GHOST. The current rule stays in effect." :
    actor + " played " + cue.label;
  return {
    key: gameKey + ":" + cue.move,
    move: cue.move, kind: cue.kind, label: cue.label, symbol: event.type === "counter-dump" ? "↩" : cue.symbol,
    counter: event.type === "counter-dump",
    duration: Motion.presentationMs(cue),
    detail: cue.erodedCount ? detail + ". The visible top card was burned first" : detail,
    at: pile, from: event.type === "counter-dump" ? seatPoint(event.seat) || pile : pile, to: cue.hasTransfer ? destination : null,
    target, count, erodedCount: cue.erodedCount,
    erodedTo: cue.erodedCount > 0 ? ashes : null,
    reveal, ashes, skipped, ruleEffect: cue.ruleEffect, ruleMarker, burnFace:cue.burnFace, playedFrom: cue.burnFace ? seatPoint(event.seat) : null, recipientName: cue.recipient === null ? null : nameForSeat(cue.recipient)
  };
}
function cardFaceStyle(card: BlindReveal["card"], ruleSet: "original" | "under-five"): CSSProperties {
  if(ruleSet==="under-five" && card.kind==="number" && card.rank===5) return {backgroundImage:"url(/experimental/pileheads-under-five.webp)",backgroundSize:"100% 100%",backgroundPosition:"center",backgroundRepeat:"no-repeat"};
  const index = card.kind === "number" ? (card.rank ?? 1) - 1 :
    10 + ACTIONS.indexOf(card.action ?? "");
  return { backgroundPosition:
    ((index % 4) * 100 / 3) + "% " + (Math.floor(index / 4) * 100 / 3) + "%" };
}
/** The four table-changing moves get one comic burst over the pile. The
 * caption underneath still carries the accessible, factual description. */
function MoveBurst({kind,label,at,character}: {kind: string; label: string; at: Point; character: string}) {
  const x=Math.max(130,Math.min(window.innerWidth-130,at.x));
  return <div className="move-burst" data-burst={kind} aria-hidden="true" style={{left:x,top:Math.max(120,at.y)}}>
    <svg viewBox="0 0 260 200" focusable="false">
      <path className="move-burst-edge" d="M130 4l19 34 39-25 2 41 52-6-26 36 42 18-42 20 24 38-51-7-5 40-38-26-20 31-20-31-38 26-5-40-51 7 24-38-42-20 42-18-26-36 52 6 2-41 39 25z"/>
      <path className="move-burst-fill" d="M130 24l14 29 32-20 2 34 41-4-20 28 33 13-33 16 19 30-40-5-4 31-30-21-14 24-14-24-30 21-4-31-40 5 19-30-33-16 33-13-20-28 41 4 2-34 32 20z"/>
    </svg>
    <strong>{label}!</strong>
    <span className="arena-cue-character" data-character={character}/>
  </div>;
}
function flightVector(from: Point, to: Point): CSSProperties {
  return {
    left: from.x, top: from.y,
    "--move-x": (to.x - from.x) + "px",
    "--move-y": (to.y - from.y) + "px"
  } as CSSProperties;
}

export default function MoveTheater({ gameKey, moveNo, phase, events, me, theme,
  nameForSeat, blindReveal, motionLevel = "balanced" }: Props) {
  const ruleSet=useContext(CardRuleSetContext);
  const [scene, setScene] = useState<Scene | null>(null);
  // Initialize from the very first rendered authoritative snapshot.
  // A resumed game may receive its first click before passive effects run;
  // an empty-key cursor would otherwise silently swallow that first move.
  const cursor = useRef<Cursor>({ key: gameKey, move: moveNo });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dumpScene, setDumpScene] = useState<Scene | null>(null);
  const dumpTrack = useRef<{active: Event | null; reply: Event | null; timer: ReturnType<typeof setTimeout> | null}>({
    active: null, reply: null, timer: null
  });
  const clearDump = () => {
    const track = dumpTrack.current;
    if (track.timer !== null) clearTimeout(track.timer);
    track.active = track.reply = null;
    track.timer = null;
  };
  const cancel = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    const previous = cursor.current;
    const frame = {gameKey, moveNo, phase, events, ruleSet, visible: document.visibilityState !== "hidden"};
    const decision = Motion.advanceCursor(previous, frame);
    cursor.current = decision.cursor;
    if (previous.key !== gameKey || moveNo < previous.move || !["play", "over"].includes(phase) || !frame.visible) {
      clearDump();
      setDumpScene(null);
    }
    const showDump = (event: Event) => {
      const cue = Motion.fromCommittedEvent(event);
      const next = cue && buildScene(event, cue, gameKey, me, nameForSeat);
      const track = dumpTrack.current;
      if (!next) return;
      const duration = motionLevel === "reduced" ? 640 : next.counter ? 900 : 780;
      track.active = event;
      setDumpScene({...next, duration});
      track.timer = setTimeout(() => {
        const queued = track.reply;
        track.active = track.reply = null;
        track.timer = null;
        if (queued) {
          setDumpScene(null);
          showDump(queued);
        } else setDumpScene(null);
      }, duration);
    };
    for (const event of Motion.dumpSequenceEvents(previous, frame)) {
      const track = dumpTrack.current;
      if (track.active && Motion.isDumpReturn(track.active, event)) {
        track.reply = event;
      } else {
        clearDump();
        setDumpScene(null);
        showDump(event);
      }
    }
    if (!decision.clear) return;
    cancel();
    const last = decision.cue ? events.findLast(event => event.move === moveNo) : null;
    const next = decision.cue && decision.cue.kind !== "dump" && last ?
      buildScene(last, decision.cue, gameKey, me, nameForSeat, blindReveal) : null;
    setScene(next);
    if (next) {
      timer.current = setTimeout(() => {
        timer.current = null;
        setScene(current => current?.key === next.key ? null : current);
      }, next.duration);
    }
  }, [gameKey, moveNo, phase, events, me, nameForSeat, blindReveal, ruleSet, motionLevel]);

  useEffect(() => {
    // Fixed screen-space vectors must not survive viewport resize or a hidden
    // tab. Do NOT cancel on scroll: mobile focus/Play actions can scroll the
    // document during the same commit and instantly erase the visual cue.
    const dismiss = () => {
      cancel();
      clearDump();
      setDumpScene(null);
      setScene(null);
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") dismiss();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("resize", dismiss);
    window.visualViewport?.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("resize", dismiss);
      window.visualViewport?.removeEventListener("resize", dismiss);
      cancel();
      clearDump();
    };
  }, []);

  const dump = dumpScene && <DumpBeat key={dumpScene.key} scene={dumpScene} theme={theme} motionLevel={motionLevel} />;
  if (!scene) return dump;
  const showTransfer = !!scene.to && scene.count > 0;
  // Flavor is optional and never replaces an actionable rule or factual label.
  const quip=motionLevel==="full"&&!scene.ruleEffect?characterQuip(scene.kind,scene.label):null;
  return <>{dump}{createPortal(
    <div className={`move-story-overlay move-story-stable theme-${theme}`} key={scene.key}
      data-move={scene.move} data-kind={scene.kind} data-motion={motionLevel}
      data-eroded={scene.erodedCount > 0} data-counter={scene.counter} data-rule-effect={scene.ruleEffect ?? undefined} data-burn-face={scene.burnFace?"true":undefined}
      style={{ "--story-ms": scene.duration + "ms" } as CSSProperties}>
      <span className="move-story-caption" role="status" aria-live="polite"
        aria-label={scene.detail} style={{
          left: scene.at.x, top: Math.max(36, scene.at.y - 94)
        }}>
        {motionLevel!=="reduced"&&(["burn","dump","ghost","snap","slam"] as string[]).includes(scene.kind)&&
          <span className="arena-cue-character" data-character={scene.kind==="burn"||scene.kind==="slam"?"burn":scene.kind==="ghost"?"ghost":scene.kind==="dump"?"chef":"hero"} aria-hidden="true"/>}
        {scene.ruleEffect ? <span className="move-rule-copy-group">
          <strong>{scene.label}</strong>
          <small className="move-rule-copy">{scene.ruleEffect === "opened" ? "Any number now" : "Same rule stays"}</small>
        </span> : quip?<span className="move-rule-copy-group"><strong>{scene.label}</strong><small className="move-rule-copy" aria-hidden="true">{quip}</small></span>:<strong>{scene.label}</strong>}
      </span>
      <span className="move-story-sigil" aria-hidden="true"
        data-kind={scene.kind} style={{left: scene.at.x, top: scene.at.y}}>
        {scene.symbol}
      </span>
      {motionLevel !== "reduced" && <svg className="arena-move-ink" viewBox="0 0 160 160" aria-hidden="true" focusable="false"
        style={{left:scene.at.x,top:scene.at.y}} data-kind={scene.kind}>
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path className="arena-ink-ring" d="M80 9a71 71 0 1 1-71 71A71 71 0 0 1 80 9Z" strokeWidth="1.5" strokeDasharray="2 7"/>
          {scene.kind === "burn" || scene.kind === "slam" ? <>
            <path d="M16 91Q26 65 18 42Q37 58 40 77M124 84Q140 56 136 29Q155 56 145 92M35 128Q47 141 58 144M108 143Q126 137 132 123" strokeWidth="4"/>
            <path d="M24 13l9 15M142 109l9 6M66 5l2 13M91 141l-3 13" strokeWidth="3"/>
          </> : scene.kind === "ghost" ? <>
            <path d="M11 68Q30 47 53 62T98 62T149 45M11 94Q35 75 58 92T102 92T149 77" strokeWidth="3" strokeDasharray="14 8"/>
          </> : scene.kind === "dump" || scene.kind === "pickup" ? <>
            <path d="M10 55h32M3 73h28M11 94h22M119 55h32M127 73h30M124 94h26" strokeWidth="3"/>
            <path d="M28 117l-12-10 3 18M133 117l12-10-3 18" strokeWidth="3"/>
          </> : scene.kind === "snap" || scene.kind === "combo" ? <>
            <path d="M13 18l19 8-7 11 19 13M143 13l-9 22-12-5-10 17M15 139l18-9 4 9 14-17M147 133l-20-10 3-10-17-7" strokeWidth="4"/>
          </> : <>
            <path d="M80 5v21M80 134v21M5 80h21M134 80h21M25 25l14 14m82 82 14 14M25 135l14-14m82-82 14-14" strokeWidth="3"/>
          </>}
        </g>
      </svg>}
      {motionLevel !== "reduced" && (["burn","slam","snap"] as string[]).includes(scene.kind) &&
        <MoveBurst kind={scene.kind} label={scene.label} at={scene.at} character={scene.kind === "snap" ? "hero" : "burn"}/>}
      <span className="move-story-impact" data-kind={scene.kind}
        style={{left: scene.at.x, top: scene.at.y}} aria-hidden="true" />
      {scene.burnFace && <div className="move-story-burn-face" data-face={scene.burnFace.action??scene.burnFace.rank}
        style={{left:scene.at.x,top:scene.at.y,"--from-x":((scene.playedFrom?.x??scene.at.x)-scene.at.x)+"px","--from-y":((scene.playedFrom?.y??scene.at.y)-scene.at.y)+"px"} as CSSProperties} aria-hidden="true"><div className={"playing-card theme-"+theme}><div className="card-art" style={cardFaceStyle(scene.burnFace,ruleSet)}/></div></div>}
      {scene.reveal && <div className={"move-story-flip theme-" + theme}
        style={{left: scene.at.x, top: scene.at.y}} aria-hidden="true">
        <div className={"playing-card theme-" + theme}>
          <div className="card-art" style={cardFaceStyle(scene.reveal,ruleSet)} />
        </div>
      </div>}
      {scene.erodedTo && <div className="move-story-erosion" data-kind="erosion"
        style={flightVector(scene.from, scene.erodedTo)} aria-hidden="true">
        <div className={"playing-card is-back theme-" + theme}><div className="card-art" /></div>
        <b>×{scene.erodedCount}</b>
      </div>}
      {showTransfer && scene.to && <div className="move-story-transfer"
        data-kind={scene.kind} data-transfer-count={scene.count} style={flightVector(scene.from, scene.to)}
        aria-hidden="true">
        <div className="move-story-stack">
          {scene.count>=3&&<div className="move-story-stack-back" />}
          {scene.count>=2&&<div className="move-story-stack-back" />}
          <div className={"playing-card is-back theme-" + theme}>
            <div className="card-art" />
          </div>
          <b>×{scene.count}</b>
        </div>
      </div>}
      {scene.kind === "dump" && !scene.counter && scene.ashes && <span className="move-story-spent"
        style={{ left: scene.ashes.x, top: scene.ashes.y }} aria-hidden="true">✕</span>}
      {scene.target && <span className="move-story-recipient"
        data-target-kind="recipient"
        style={{left: scene.target.x, top: scene.target.y}} aria-hidden="true" />}
      {scene.skipped.map(({seat, at}) => <span className="move-skip-seat" key={seat} data-skipped-seat={seat}
        aria-hidden="true" style={{left: at.x, top: at.y, width: at.width, height: at.height}}>
        <small>SKIPPED</small>
      </span>)}
      {scene.ruleMarker && <span className="move-rule-marker-accent" aria-hidden="true" style={{
        left: scene.ruleMarker.x, top: scene.ruleMarker.y, width: scene.ruleMarker.width + 10, height: scene.ruleMarker.height + 8
      }} />}
    </div>, document.body
  )}</>;
}

function DumpBeat({scene, theme, motionLevel}: {scene: Scene; theme: Props["theme"]; motionLevel: MotionLevel}) {
  const end = scene.to ?? scene.target ?? scene.at;
  const start = scene.from;
  const compact = motionLevel === "reduced";
  const labelPoint = scene.counter && !scene.count ? scene.at : end;
  const chipX = Math.max(105, Math.min(window.innerWidth - 105, labelPoint.x));
  const chipY = Math.max(54, Math.min(window.innerHeight - 55, labelPoint.y - 48));
  return createPortal(<div className={`move-story-overlay dump-boomerang theme-${theme}`}
    data-kind="dump" data-counter={scene.counter} data-motion={motionLevel} data-move={scene.move}
    style={{"--story-ms": scene.duration + "ms"} as CSSProperties}>
    <span className="dump-kickoff" aria-hidden="true" style={{left:start.x, top:Math.max(33, start.y - 42)}}>
      {scene.label}
    </span>
    {!compact && <MoveBurst kind="dump" label={scene.label} at={start} character="chef"/>}
    {!compact && scene.to && scene.count > 0 && <>
      {scene.counter && <div className="dump-return-card" aria-hidden="true"
        style={{left:start.x,top:start.y}}>
        <div className={`playing-card theme-${theme}`}><div className="card-art"
          style={{backgroundImage:"url(/stack-media/cards/face-15-280.webp)",backgroundSize:"100% 100%",backgroundPosition:"center"}} /></div>
      </div>}
      <div className="move-story-transfer dump-flight" aria-hidden="true"
        data-transfer-count={scene.count} style={flightVector(start,end)}>
        <div className="move-story-stack">
          {scene.count>=3 && <div className="move-story-stack-back"/>}
          {scene.count>=2 && <div className="move-story-stack-back"/>}
          <div className={`playing-card is-back theme-${theme}`}><div className="card-art"/></div>
        </div>
      </div>
      <span className="dump-landing-ring" aria-hidden="true" style={{left:end.x,top:end.y}}/>
    </>}
    <span className="dump-receipt" role="status" aria-live="polite" aria-label={scene.detail}
      style={{left:chipX,top:chipY}}>
      <strong>{scene.count ? `+${scene.count}` : scene.label}</strong>
      {scene.count > 0 && <span>{scene.recipientName}</span>}
      {scene.counter && scene.count > 0 && <small>RETURNED</small>}
      {motionLevel==="full"&&<small aria-hidden="true">{characterQuip("dump",scene.label)}</small>}
    </span>
  </div>,document.body);
}
