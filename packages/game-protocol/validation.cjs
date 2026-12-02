"use strict";

// Validate the required wire shape before rendering it. Unknown additive
// fields are allowed for rolling deployments. This is not a game invariant
// check; the authoritative engine remains on the server.
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const int = value => Number.isSafeInteger(value) && value >= 0;
const text = value => typeof value === "string";
const bool = value => typeof value === "boolean";
const list = (value, guard) => Array.isArray(value) && value.every(guard);
const optional = (value, guard) => value === undefined || guard(value);
const nullable = (value, guard) => value === null || guard(value);
const oneOf = (value, values) => values.includes(value);
const roomCode = value => text(value) && /^[A-HJ-NP-Z2-9]{8}$/.test(value);
const cardFace = value => object(value) && (
  value.kind === "number" && int(value.rank) ||
  value.kind === "action" && oneOf(value.action, ["reset", "ghost", "under", "skip", "burn", "dump"])
);
const card = value => cardFace(value) && int(value.id);
const move = value => object(value) &&
  oneOf(value.type, ["play", "take", "slam", "followup", "counter-dump", "counter-pass"]) &&
  optional(value.source, source => oneOf(source, ["hand", "up", "down"])) &&
  optional(value.ids, ids => list(ids, int)) &&
  optional(value.target, int) && optional(value.index, int);
const event = value => object(value) && text(value.type) && int(value.seat);
const publicSeat = value => object(value) && int(value.seat) && bool(value.out) &&
  int(value.handCount) && int(value.downCount) && int(value.pickups) &&
  list(value.up, card) && optional(value.hand, cards => list(cards, card)) &&
  optional(value.blindSlots, slots => list(slots, int));
const member = value => object(value) && int(value.seat) && text(value.name) && text(value.presence);
const seatRef = value => object(value) && int(value.seat);
const limit = value => object(value) && oneOf(value.type, ["under", "min"]) && optional(value.value, int);
function isReaction(value) {
  return object(value) && text(value.id) && value.id.length > 0 && int(value.seat) &&
    oneOf(value.kind, ["fire", "wow", "laugh", "ouch", "gg"]) && int(value.at);
}
function isRoom(value) {
  if (!object(value) || value.ok !== true || !roomCode(value.code) ||
      !int(value.revision) || !int(value.me) || !bool(value.host) ||
      !int(value.capacity) || value.capacity < 2 || value.me >= value.capacity ||
      !text(value.status) || !list(value.members, member) ||
      !optional(value.session, text)) return false;
  const g = value.game;
  return object(g) && oneOf(g.phase, ["setup", "play", "over"]) &&
    int(g.turn) && int(g.moves) && int(g.round) && g.round >= 1 &&
    int(g.stockCount) && int(g.ashesCount) && list(g.pile, card) &&
    nullable(g.limit, limit) && nullable(g.pendingDump, seatRef) &&
    optional(g.pendingCounter, counter => nullable(counter, c =>
      seatRef(c) && int(c.attacker) && int(c.count))) &&
    nullable(g.loser, int) && list(g.finishedOrder, int) &&
    list(g.botSeats, int) && list(g.players, publicSeat) &&
    g.players.length === value.capacity && g.turn < g.players.length &&
    g.players.every((p, index) => p.seat === index &&
      (index === value.me || (p.hand === undefined && p.blindSlots === undefined))) &&
    list(g.events, event) && list(g.legal, move) && list(g.slam, move) &&
    list(g.followup, move) && list(g.setupReady, bool) &&
    g.setupReady.length === g.players.length &&
    optional(g.reactions, reactions => list(reactions, isReaction)) &&
    optional(g.blindReveal, reveal => nullable(reveal, r =>
      seatRef(r) && cardFace(r.card) && int(r.move) && int(r.expiresAt)));
}
function isReactionResponse(value) {
  return object(value) && value.ok === true && roomCode(value.code) && isReaction(value.reaction);
}
module.exports = { isRoom, isReaction, isReactionResponse };
