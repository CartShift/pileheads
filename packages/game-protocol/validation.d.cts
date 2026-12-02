import type { Room, Reaction } from "./index";
export function isRoom(value: unknown): value is Room;
export function isReaction(value: unknown): value is Reaction;
export function isReactionResponse(value: unknown): value is { ok: true; code: string; reaction: Reaction };
