import type { Move } from "./engine";
import type { Room, RoomMoveCommand, Reaction } from "../../../packages/game-protocol";
import { isRoom, isReactionResponse } from "../../../packages/game-protocol/validation.cjs";
export type { Reaction, BlindReveal, PublicSeat, RoomGame, Room, RoomMoveCommand, RoomCommandResult } from "../../../packages/game-protocol";

export const backendOrigin = (process.env.NEXT_PUBLIC_STACK_API_ORIGIN || "").replace(/\/$/, "");
export class RoomError extends Error {}
async function request<T extends object, R>(payload: T, validate: (value: unknown) => value is R,
  token?: string | null, signal?: AbortSignal): Promise<R> {
  // Never retry unknown-result card moves automatically. The caller can fetch
  // a new authoritative snapshot when a request is interrupted.
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 20000);
  // Compose cancellation without AbortSignal.any, which is not available on
  // some older mobile Safari/embedded WebViews.
  const cancel = () => timeout.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, {once:true});
  try {
    const response = await fetch(`${backendOrigin}/api/pilehead`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: timeout.signal
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok === false)
      throw new RoomError(typeof result?.error === "string" ? result.error : `HTTP ${response.status}`);
    if (!validate(result)) throw new RoomError("invalid_response");
    return result;
  } catch (error) {
    if (error instanceof RoomError) throw error;
    if (error instanceof Error && error.name === "AbortError")
      throw new RoomError("request_timeout");
    throw new RoomError("network_unavailable");
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", cancel); }
}
export function requestRoom<T extends object>(payload: T, token?: string | null,
  signal?: AbortSignal): Promise<Room> {
  return request(payload, isRoom, token, signal);
}
export function requestReaction(code: string, kind: Reaction["kind"], token: string): Promise<{ ok: true; code: string; reaction: Reaction }> {
  return request({ action: "react", code, kind }, isReactionResponse, token);
}
export function sessionKey(code: string) { return `stack-next-room-${code.toUpperCase()}`; }
export function roomMove(choice: Move, code: string, revision: number): RoomMoveCommand {
  return { action: "move", code, revision, move: choice };
}
