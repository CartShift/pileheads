"use strict";
const assert = require("node:assert/strict");
const { isRoom, isReaction, isReactionResponse } = require("../packages/game-protocol/validation.cjs");
const card = { id: 1, kind: "number", rank: 5 };
const player = seat => ({ seat, out: false, up: [card], handCount: 1, downCount: 3, pickups: 0 });
const snapshot = {
  ok: true, code: "ABCDEFGH", revision: 1, status: "playing", me: 0, host: true, capacity: 2,
  members: [{ seat: 0, name: "Player", presence: "online" }],
  game: { phase: "play", turn: 0, moves: 1, round: 1, stockCount: 30, pile: [card], ashesCount: 0,
    limit: null, pendingDump: null, loser: null, finishedOrder: [], botSeats: [1],
    players: [{ ...player(0), hand: [card], blindSlots: [0, 1, 2] }, player(1)],
    events: [{ type: "play", seat: 0 }], legal: [{ type: "play", source: "hand", ids: [1] }],
    slam: [], followup: [], setupReady: [true, true] }
};
assert(isRoom(snapshot));
assert(isRoom({ ...snapshot, futureField: true, game: { ...snapshot.game, futureField: {} } }));
for (const modify of [
  r => { r.revision = "1"; }, r => { r.game = null; }, r => { r.game.pile = [{}]; },
  r => { r.game.players[1].hand = [card]; }, r => { r.game.players[1].blindSlots = [0]; },
  r => { r.game.legal = [{ type: "unknown" }]; }, r => { r.game.setupReady = []; },
  r => { r.game.reactions = [{ kind: "unknown" }]; }
]) {
  const invalid = structuredClone(snapshot);
  modify(invalid);
  assert(!isRoom(invalid));
}
const reaction = { id: "event", seat: 1, kind: "fire", at: 123 };
assert(isReaction(reaction));
assert(isReactionResponse({ ok: true, code: snapshot.code, reaction }));
assert(!isRoom({ ok: true, code: snapshot.code, reaction }));
assert(!isReactionResponse(snapshot));
assert(!isReaction({ ...reaction, at: "123" }));
assert(!isReactionResponse({ ok: false, code: snapshot.code, reaction }));
console.log("PASS room and reaction wire validation");
