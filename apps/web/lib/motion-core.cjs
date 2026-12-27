"use strict";

/**
 * Pure presentation contract for a committed STACK engine event.
 *
 * Never infer a hidden card, invent a transfer count, replay the event queue,
 * or modify a game turn. All scenes are advisory: current table state wins.
 *
 * Intentionally CommonJS so the Next/React client and the repo's Node 24
 * regression suite execute the *same* classification code.
 */
const EFFECTS = Object.freeze({
  burn:   { label: "BURN",  symbol: "✹",  duration: 960, accent: "ember" },
  dump:   { label: "DUMP",  symbol: "➜",  duration: 620, accent: "pink" },
  pickup: { label: "TAKE",  symbol: "↑",  duration: 500, accent: "gold" },
  reject: { label: "NO",    symbol: "×",  duration: 1330, accent: "red" },
  reset:  { label: "RESET", symbol: "↺",  duration: 800, accent: "blue" },
  ghost:  { label: "GHOST", symbol: "◌",  duration: 800, accent: "violet" },
  under:  { label: "1–4",   symbol: "1–4",duration: 480, accent: "mint" },
  skip:   { label: "SKIP",  symbol: "»",  duration: 820, accent: "yellow" },
  snap:   { label: "SNAP",  symbol: "✦",  duration: 860, accent: "lime" },
  slam:   { label: "SLAM",  symbol: "✹",  duration: 1080, accent: "ember" },
  combo:  { label: "COMBO", symbol: "✦",  duration: 410, accent: "lime" }
});

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function chooseKind(event, ruleSet) {
  if (!event || event.type === "dump-pending") return null;
  if (event.type === "blind-fail") return "reject";
  if (event.type === "take") return "pickup";
  if (event.action === "dump" || event.reason === "dump") return "dump";
  if (event.type === "slam" || event.reason === "slam") return "slam";
  if (event.type === "followup" || event.reason === "snap") return "snap";
  if (event.burned || event.action === "burn" || event.reason === "four") return "burn";
  if (event.action === "reset") return "reset";
  if (event.action === "under" || (ruleSet === "under-five" && event.type === "play" && event.rank === 5 && !event.action)) return "under";
  if (event.action === "ghost") return "ghost";
  if (event.action === "skip") return "skip";
  if (validCount(event.bridgeCount) > 0) return "combo";
  return null;
}

// A face may only come from the committed public play event. Historical
// snapshots without rank/action metadata must never invent a card.
function publicBurnFace(event, destination) {
  if(destination!=="ashes" || !event || !["play","slam","followup"].includes(event.type))return null;
  if(["reset","ghost","under","skip","burn","dump"].includes(event.action))
    return {kind:"action",action:event.action};
  if(event.action!=null || !Number.isInteger(event.rank) || event.rank<1 || event.rank>10)return null;
  return {kind:"number",rank:event.rank};
}

function fromCommittedEvent(event, ruleSet) {
  if (!event || !Number.isSafeInteger(event.move) || event.move < 0 ||
      !Number.isSafeInteger(event.seat) || event.seat < 0) return null;
  const selected = chooseKind(event, ruleSet);
  if (!selected) return null;
  // Completing four with SNAP *is a burn*. Preserve the interrupt's identity
  // in the cue label, but use the actual ash-transfer choreography.
  const snapBurn = selected === "snap" && event.burned === true;
  const kind = snapBurn ? "burn" : selected;
  const spec = kind === 'under' && ruleSet === 'under-five' ? {...EFFECTS.under,label:'1–5',symbol:'1–5'} : EFFECTS[kind];

  // An actual burn takes precedence over the name of an interrupt.
  // A SNAP can complete four and burn; it should remain recognizably SNAP.
  const burned = kind === "burn" || kind === "slam" ||
    (kind === "snap" && event.burned === true);
  let destination = burned ? "ashes" :
    (kind === "dump" || kind === "pickup" || kind === "reject") ? "hand" : null;

  const recipient = kind === "dump" ? event.target :
    destination === "hand" ? event.seat : null;
  // Never show a flight toward an unknown player.
  if (destination === "hand" && (!Number.isSafeInteger(recipient) || recipient < 0))
    destination = null;
  const transferCount = burned ? validCount(event.burnedCount) :
    destination === "hand" ? (validCount(event.takenCount) ??
      validCount(event.count)) : null;

  const erodedCount = (kind === "dump" || kind === "pickup" || kind === "reject")
    ? (validCount(event.erodedCount) ?? 0) : 0;

  // Historical online saves only report the first skipped seat. Do not
  // infer other affected seats from a card count or a later room snapshot.
  const isSeat = seat => Number.isSafeInteger(seat) && seat >= 0;
  let skippedSeats = [];
  if (kind === "skip") {
    if (Array.isArray(event.skippedSeats)) {
      skippedSeats = event.skippedSeats.filter(isSeat);
      if (skippedSeats.length === 0) return null;
    } else if (isSeat(event.target)) skippedSeats = [event.target];
  }
  const ruleEffect = kind === "reset" ? "opened" : kind === "ghost" ? "kept" : null;
  return Object.freeze({
    kind, label: event.type === "counter-dump" ? "COUNTER DUMP" : snapBurn ? "SNAP + BURN" :
      skippedSeats.length > 1 ? `SKIP ×${skippedSeats.length}` : spec.label, symbol: spec.symbol,
    // The top-card erosion must visibly finish BEFORE the remaining pile
    // moves. Longer presentation never postpones turns, and a newer move
    // can safely dismiss the older effect.
    duration: erodedCount > 0 ? Math.max(900, spec.duration) : spec.duration,
    accent: spec.accent, actor: event.seat,
    recipient: Number.isSafeInteger(recipient) ? recipient : null,
    skippedSeats, ruleEffect,
    destination, transferCount,
    hasTransfer: destination !== null && transferCount !== null && transferCount > 0,
    erodedCount,
    move: event.move,
    burnFace: publicBurnFace(event, destination),
    // Public reveal is separately matched by move + seat in React.
    reveal: kind === "reject"
  });
}

// A public burning card first lands on the pile, then the burst and the ashes
// transfer play. Everything that waits for a scene uses this single number.
const LANDING_MS = 300;
function presentationMs(cue) {
  return !cue ? 0 : cue.duration + (cue.burnFace ? LANDING_MS : 0);
}

/**
 * A pure, testable version of the event cursor used by the React director.
 * The newest *committed* move wins. We never display historical scenes after
 * reconnect/refresh, even if the full server event log arrived at once.
 */
function advanceCursor(previous, input) {
  const old = previous || { key: "", move: 0 };
  const key = String(input.gameKey || "");
  const move = Number.isSafeInteger(input.moveNo) ? input.moveNo : 0;
  // A real final action still deserves its committed feedback. First-load
  // finished games never replay because the cursor is initialized at moveNo.
  if (old.key !== key || !["play", "over"].includes(input.phase))
    return { cursor: { key, move }, cue: null, clear: true };

  if (move <= old.move) return {
    cursor: move < old.move ? { key, move } : old,
    cue: null,
    clear: move < old.move
  };
  const event = input.events?.findLast?.(e => e?.move === move);
  const cue = input.visible === false ? null : fromCommittedEvent(event, input.ruleSet);
  return { cursor: { key, move }, cue, clear: true };
}

// The DUMP boomerang is the only two-move presentation. It may read one
// adjacent committed event when polling delivered both halves together.
function isDumpReturn(out, back) {
  return !!out && !!back && out.type !== "counter-dump" && out.type !== "dump-pending" &&
    chooseKind(out) === "dump" && back.type === "counter-dump" &&
    back.move === out.move + 1 && out.target === back.seat && back.target === out.seat &&
    validCount(out.takenCount) > 0 && out.takenCount === back.takenCount;
}

function dumpSequenceEvents(previous, input) {
  if (previous?.key !== input.gameKey || input.visible === false ||
      !["play", "over"].includes(input.phase) || !(input.moveNo > previous.move)) return [];
  const latest = input.events?.findLast?.(event => event?.move === input.moveNo);
  if (chooseKind(latest) !== "dump") return [];
  const prior = input.events.findLast(event => event?.move === input.moveNo - 1);
  return prior && prior.move > previous.move && isDumpReturn(prior, latest)
    ? [prior, latest] : [latest];
}

/**
 * Sound uses the exact same committed-move identity as presentation, but
 * still plays the subtle "play" sound for ordinary (non-cinematic) moves.
 * A room switch, resume, rewind, hidden tab or merely enabling sound cannot
 * replay old events. No queue, no speculative sound and no token leakage.
 */
function advanceSoundCursor(previous, snapshot) {
  const key = String(snapshot?.gameKey || "");
  const move = Number.isSafeInteger(snapshot?.moveNo) && snapshot.moveNo >= 0
    ? snapshot.moveNo : 0;
  const cursor = { key, move };
  const fresh = previous?.key === key && move > previous.move;
  const committed = snapshot?.event?.move === move &&
    Number.isSafeInteger(snapshot?.event?.seat);
  return {
    cursor,
    shouldPlay: !!(fresh && committed && snapshot?.enabled === true &&
      snapshot?.visible !== false &&
      (snapshot?.phase === "play" || snapshot?.phase === "over"))
  };
}

/** Lifecycle cues are separate from committed card moves. Initial hydration
 * is silent unless the client explicitly initiated a new deal. */
function advanceRoundCursor(previous, input) {
  const next = {
    key: input.gameKey, room: input.roomCode ?? null,
    phase: input.phase, move: input.moveNo, turn: input.turn
  };
  let cue = null;
  if (next.phase === "setup" && previous?.key !== next.key &&
      (input.freshDeal === true ||
        (next.room && previous?.room === next.room && previous.phase === "over")))
    cue = "deal";
  else if (previous?.key === next.key && previous.phase === "setup" &&
      next.phase === "play" && next.move === 0)
    cue = "start";
  else if (previous?.key === next.key && previous.phase === "play" &&
      next.phase === "play" && next.move === previous.move + 1 && next.turn !== previous.turn)
    cue = "handoff";
  return { cursor: next, cue: input.visible === false || input.reduced === true ? null : cue };
}

module.exports = {
  LANDING_MS, presentationMs,
  EFFECTS, chooseKind, fromCommittedEvent, advanceCursor, advanceSoundCursor, advanceRoundCursor, dumpSequenceEvents, isDumpReturn
};
