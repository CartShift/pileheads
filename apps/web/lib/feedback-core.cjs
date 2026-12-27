"use strict";
// Pure dispatch policy: no browser, timer or engine mutation.
function volumeValue(value) {
  const n = Number(value);
  return value === null || value === "" || !Number.isFinite(n) ? 70 : Math.max(0, Math.min(100, Math.round(n)));
}
function committedFeedback(event, cue, phase, me, loser) {
  if (phase === "over") return loser === me ? "loss" : "win";
  if (event?.type === "counter-dump") return "counter";
  if (cue?.kind === "reject") return "reject";
  if (cue?.kind === "slam" || (event?.type === "followup" && event.burned)) return "slam";
  const kind = cue?.kind;
  return kind === "pickup" ? "take" :
    ["burn","snap","dump","reset","ghost","under","skip"].includes(kind) ? kind : "play";
}
/** Sound follows the visible card: it lands when the card lands. Ordinary
 * number cards rise slightly in pitch with their rank. */
function soundTiming(event, cue, phase, me) {
  const rate = !cue && Number.isInteger(event?.rank) ? .9 + event.rank * .02 : 1;
  if (phase === "over") return {delayMs: 420, rate: 1};
  if (cue?.burnFace) return {delayMs: 280, rate};
  if (cue?.kind === "reject") return {delayMs: 400, rate};
  if (cue && !["reset","ghost","under","skip","combo","snap"].includes(cue.kind)) return {delayMs: 60, rate};
  return {delayMs: event?.seat === me ? 170 : 240, rate};
}
const HAPTICS = Object.freeze({
  select: 8, play: 12, take: 22, reject: [22,40,22],
  burn: [20,28,35], slam: [25,25,35], snap: [10,22,10],
  dump: [18,30,18], counter: [12,25,24], win: [12,30,12,30,25], loss: 30
});
module.exports = {volumeValue, committedFeedback, soundTiming, HAPTICS};
