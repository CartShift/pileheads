"use client";
import type { ReactNode } from "react";
import type { Card, Move } from "../lib/engine";
import type { Room, RoomGame } from "../lib/room";

export default function ActionDock({g, mode, room, ready, allReady, joined, busy, undoAvailable, undo, onRematch, onCancelRematch, resultShare, me, nameForSeat, playMove, liveSeats, chooseDumpSeat, needsTarget, playSelected, onCancelTarget, selectedCards, active, rule, onAutoArrange, onStart, onReady, onInvite, inviteCopied=false}: {
  g: RoomGame; mode: "home" | "local" | "online"; room: Room | null; ready: boolean; allReady: boolean;
  joined: boolean; busy: boolean; undoAvailable: boolean; undo: () => void; onRematch: () => void; onCancelRematch:()=>void; resultShare?: ReactNode;
  me: number; nameForSeat: (seat: number) => string; playMove: (move: Move) => void;
  liveSeats: number[]; chooseDumpSeat: (seat: number) => void; needsTarget: boolean;
  playSelected: (target?: number) => void; onCancelTarget: () => void; selectedCards: Card[];
  active: boolean; rule: string; onAutoArrange: () => void; onStart: () => void; onReady: () => void;
  onInvite?:()=>void; inviteCopied?:boolean;
}) {
  const requiredHumans=g.players.length-g.botSeats.length;
  const joinedHumans=room?.members.length??0;
  const readyHumans=room?.members.filter(member=>g.setupReady[member.seat]).length??0;
  const missingHumans=Math.max(0,requiredHumans-joinedHumans);
  const announcement = g.phase === "setup" ? (mode==="online"&&!joined ? `${missingHumans} more ${missingHumans===1?"player":"players"} needed. Invite friends or arrange your cards.` : ready ? "Ready. Waiting for the round to start." : "Choose three face-up cards.") :
    g.phase === "over" ? `Round complete. ${nameForSeat(g.finishedOrder[0] ?? -1)} finished first.` :
    g.pendingCounter ? (g.pendingCounter.seat === me ? `Counter DUMP available. Return ${g.pendingCounter.count} ${g.pendingCounter.count===1?"card":"cards"} or keep them.` : `Waiting for ${nameForSeat(g.pendingCounter.seat)} to resolve DUMP.`) :
    g.pendingDump ? (g.pendingDump.seat === me ? "Choose who takes the pile." : `Waiting for ${nameForSeat(g.pendingDump.seat)} to choose a DUMP target.`) :
    needsTarget ? "Choose an opponent to receive the pile." :
    `${active ? "Your turn." : `${nameForSeat(g.turn)} is playing.`}${g.followup.length ? " SNAP available." : ""}${g.slam.length ? " SLAM available." : ""}${active ? ` ${rule}.` : ""}`;
  // Ordinary turns need no visible dock. Keep the live announcement mounted
  // for assistive technology without consuming a grid row.
  if(g.phase==="play"&&!g.pendingDump&&!g.pendingCounter&&!needsTarget)
    return <span className="tabletop-announcement" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>;
  return <div className="control-panel" aria-label="Game actions" data-action-phase={g.phase} data-action-context={g.pendingCounter?"counter":g.pendingDump||needsTarget?"target":selectedCards.length?"selected":active?"turn":"waiting"}>
        <span className="tabletop-announcement" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
        {g.phase === "setup" ? (
          <div className="setup-controls" data-setup-state={mode==="online"?!joined?"waiting":allReady?"ready":"arranging":"local"}>
            <div><strong>{mode === "online" ? !joined?`${joinedHumans}/${requiredHumans} players joined`:`${readyHumans}/${requiredHumans} players ready` : "Set up your cards"}</strong>
              <p>{mode === "online" && !joined ? `${missingHumans} more ${missingHumans===1?"player":"players"} needed. Invite friends while you arrange your cards.` : ready ?
                allReady ? room?.host ? "Everyone is ready. Start the round!" : "Everyone is ready. Waiting for the host to start." : "You’re ready. Waiting for other players." :
                "Choose the three cards to leave face-up."}</p></div>
            {mode === "local" ? <div className="button-group">
              <button className="secondary-button" onClick={onAutoArrange}>Auto arrange</button>
              <button className="primary-button" onClick={onStart}>Start round</button></div> :
              <div className="button-group">
                {!joined&&onInvite&&<button type="button" className="primary-button lobby-invite-action" onClick={onInvite}>{inviteCopied?"Invite copied":"Invite friends"}</button>}
                <button className={joined&&!ready?"primary-button":"secondary-button"} disabled={busy}
                  onClick={onReady}>{ready ? "Change cards" : "I'm ready"}</button>
                {room?.host&&allReady&&joined&&<button className="primary-button" disabled={busy}
                  onClick={onStart}>Start round</button>}
              </div>}
          </div>
        ) : g.phase === "over" ? <div className="setup-controls">
          <div><strong>{g.roundLimit&&g.round>=g.roundLimit?"Tournament complete":g.roundLimit?"Next round":"Round complete"}</strong>{g.roundLimit&&g.round<g.roundLimit&&<p role="status">{g.rematchReady?.filter(Boolean).length??0}/{g.humanCount??g.players.length-g.botSeats.length} humans ready for round {g.round+1}</p>}</div>
          <div className="button-group">
            {mode==="online"&&!g.publicMatch&&!g.roundLimit&&g.botSeats.length===0&&g.loser===me&&<p className="standings-personal">Revenge pending. Same table, fresh cards.</p>}
            {!(g.roundLimit && g.round>=g.roundLimit) && (g.roundLimit&&g.rematchReady?.[me]?<button className="secondary-button" disabled={busy} onClick={onCancelRematch}>Cancel ready</button>:<button className="primary-button" disabled={busy}
              onClick={onRematch}>Play another round</button>)}
            {mode === "local" && undoAvailable &&
              <button className="secondary-button" data-hotkey="undo" onClick={undo}>Undo last move</button>}
            {resultShare}
          </div>

        </div> : g.pendingCounter ? <div className={g.pendingCounter.seat === me ? "setup-controls dump-counter-choice" : "setup-controls"}>
          {g.pendingCounter.seat === me ? <>
            <div className="dump-counter-copy"><span aria-hidden="true">↶</span><div><strong>COUNTER DUMP</strong><p>{nameForSeat(g.pendingCounter.attacker)} sent you {g.pendingCounter.count} {g.pendingCounter.count===1?"card":"cards"}. Spend your DUMP to send them back, or keep them.</p></div></div>
            <div className="button-group">
              <button className="primary-button" disabled={busy || !g.legal.some(m => m.type === "counter-dump")} onClick={() => { const m = g.legal.find(m => m.type === "counter-dump"); if (m) playMove(m); }}>Return {g.pendingCounter.count} {g.pendingCounter.count === 1 ? "card" : "cards"}</button>
              <button className="secondary-button" disabled={busy} onClick={() => playMove({type:"counter-pass"})}>Keep cards</button>
            </div>
          </> : <div><strong>Waiting for {nameForSeat(g.pendingCounter.seat)}</strong><p>Resolving the DUMP.</p></div>}
        </div> : g.pendingDump?.seat === me ? <div className="setup-controls">
          <div><strong>Choose who takes the pile</strong><p>Tap an active opponent at the table, or choose their name below.</p></div>
          <div className="button-group">{liveSeats.map(seat =>
            <button className="primary-button" key={seat} disabled={busy} onClick={() => chooseDumpSeat(seat)
            }>{nameForSeat(seat)}</button>)}</div>
        </div> : g.pendingDump ? <div className="setup-controls"><div role="status"><strong>Waiting for {nameForSeat(g.pendingDump.seat)}</strong><p>Choosing who takes the pile.</p></div></div> : needsTarget ? <div className="setup-controls">
          <div><strong tabIndex={-1} data-dump-target-heading>Choose a DUMP target</strong><p>Tap an active opponent at the table, or choose their name below.</p></div>
          <div className="button-group">
            {liveSeats.map(seat => <button key={seat} className="primary-button" disabled={busy}
              onClick={() => playSelected(seat)}>{nameForSeat(seat)}</button>)}
            <button className="secondary-button" disabled={busy} onClick={onCancelTarget}>Cancel</button>
          </div>
        </div> : null}
      </div>;
}
