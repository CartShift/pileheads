"use client";
import { useRef, type MouseEvent } from "react";
import type { RoomGame } from "../lib/room";
import { PlayingCard, type DeckTheme } from "./card-view";

function TakePileIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M6.5 13.5V7.75a1.75 1.75 0 0 1 3.5 0V5a1.75 1.75 0 0 1 3.5 0v1.75a1.75 1.75 0 0 1 3.5 0V9a1.75 1.75 0 0 1 3.5 0v5.5a7 7 0 0 1-7 7h-1c-2 0-3.75-.75-5.2-2.1l-4.25-4.1a1.75 1.75 0 0 1 2.4-2.55l1.05.75Zm3.5-5v2m3.5-4v4M17 9v2"/>
  </svg>;
}

export default function CenterBoard({g, theme: deckTheme, canPlay, canTake, mustTake, active, selectedCount, busy, playSelected, takePile, freshBlindMove, rule, onInspect}: {
  g: RoomGame; theme: DeckTheme; canPlay: boolean; canTake:boolean; mustTake:boolean; active:boolean; selectedCount:number; busy: boolean;
  playSelected: () => void; takePile:()=>void; freshBlindMove: number | null; rule: string; onInspect: () => void;
}) {
  // Selecting a legal group changes the main pile target to play, but
  // voluntary pickup remains an explicit secondary action. Dragging still uses
  // the same drop target and engine-provided legal move groups.
  const offerPlay=active&&canPlay&&selectedCount>0;
  const offerTake=active&&canTake;
  const pileTitleRef = useRef<HTMLSpanElement>(null);
  const commitFromButton = (event: MouseEvent<HTMLButtonElement>, commit: () => void) => {
    // Keyboard activation can remove this button or disable it during a sync.
    // Leave focus at the pile so Tab continues through the table in order.
    if (event.detail === 0 && document.activeElement === event.currentTarget) {
      pileTitleRef.current?.focus({preventScroll:true});
    }
    commit();
  };
  const visiblePile=g.pile.slice(-5);
  // Keep the readable top card centered. Older public cards retain a modest,
  // deterministic offset instead of fanning the entire stack on every move.
  const stackPose=(index:number, id:number)=>{
    const depth=visiblePile.length-1-index;
    if(depth===0)return "translate(0px, 0px) rotate(0deg)";
    const direction=id%2===0?1:-1;
    return `translate(${direction*(3+depth*2)}px, ${depth*3}px) rotate(${direction*(2+depth)}deg)`;
  };
  return <div className="table-center">
          <div className="pile-zone" data-pile-kind="stock" data-stock-depth={Math.min(g.stockCount, 5)}>
            <span className="pile-title">Draw</span>
            <div className="pile-slot">
              {g.stockCount > 0 ? <PlayingCard hidden theme={deckTheme} /> : <div className="slot-empty">Empty</div>}
              {g.stockCount > 1 && <span className="stack-depth" />}
            </div>
            <span className="pile-counter">{g.stockCount} {g.stockCount===1?"card":"cards"}</span>
          </div>
          <div className="pile-zone is-main" data-pile-kind="played" data-pile-size={g.pile.length}>
            <span className="pile-title" ref={pileTitleRef} tabIndex={-1}>The pile</span>
            <span key={rule} title={rule} className="pile-rule-marker" data-rule={g.limit?.type ?? "open"} aria-label={rule}>{g.limit?.type === "under" ? (g.ruleSet==="under-five"?"1–5":"1–4") : g.limit?.type === "min" ? g.limit.value + " or higher" : "Any number"}</span>
            <div className={"pile-slot played " + (offerPlay && !busy ? "is-drop-ready" : "")}
              data-drop-target="pile" data-pile-action={offerPlay?"play":offerTake?"take":"none"}
              onClick={offerPlay && !busy ? () => playSelected() : undefined}>
              {visiblePile.map((card, i) => <div key={card.id} data-pile-top={i===visiblePile.length-1?"true":undefined}
                  className={"pile-layer" + (freshBlindMove === g.moves && g.pile.at(-1)?.id === card.id ? " is-blind-reveal" : "")} style={{ transform: stackPose(i,card.id) }}>
                  <PlayingCard card={card} theme={deckTheme} />
                </div>)}
              {!g.pile.length && <div className="slot-empty city-pile-empty"><svg viewBox="0 0 48 36" aria-hidden="true" focusable="false"><path d="M3 7l12 9L24 2l9 14L45 7l-6 24H9z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><path d="M10 26h28" stroke="currentColor" strokeWidth="2"/></svg><span>Pile clear</span></div>}
            </div>
              <span className="pile-counter">{g.pile.length} {g.pile.length===1?"card":"cards"}</span>
          </div>
          <div className="pile-zone" data-pile-kind="ashes" data-ashes={g.ashesCount>0?"present":"empty"}>
            <span className="pile-title">Burned</span>
            <div className="pile-slot burned">
              <span className="burn-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                  strokeLinecap="round" strokeLinejoin="round" focusable="false">
                  <path d="M12 2c1 4.5-2.5 5.5-2.5 9.5C7.8 11 7 9.7 7 8c-2 2.5-3 4.5-3 7a8 7 0 0 0 16 0c0-3.5-2-6.5-4-8.5 0 2-1 3.5-2 4 .5-3.5-.5-6-2-8.5Z"/>
                  <path d="M12 13c-1.6 1.8-3 3.3-3 5a3 3 0 0 0 6 0c0-1.7-1.4-3.2-3-5Z"/>
                </svg>
              </span>
            </div>
            <span className="pile-counter">{g.ashesCount} removed</span>
          </div>
          {(g.phase === "play" || g.pile.length > 0) && <div className="pile-action-bar">
            {offerTake && (!mustTake || offerPlay) && <button type="button" className="pile-icon-action pile-take-optional"
              aria-label="Take pile" title="Take pile" data-hotkey="take" disabled={busy} onClick={event => commitFromButton(event, takePile)}>
              <TakePileIcon/><span>Take</span>
            </button>}
            {offerPlay && <button type="button" className="pile-direct-action pile-play-action" data-hotkey="play"
              disabled={busy} onClick={event => commitFromButton(event, playSelected)}>Play cards ({selectedCount})</button>}
            {offerTake && mustTake && !offerPlay && <button type="button" className="pile-direct-action pile-take-required"
              data-hotkey="take" disabled={busy} onClick={event => commitFromButton(event, takePile)}><TakePileIcon/>Take pile</button>}
            {g.pile.length > 0 && <button type="button" className="pile-icon-action pile-inspect-action"
              aria-label="Inspect pile" title="Inspect pile" onClick={onInspect}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
                strokeLinecap="round" aria-hidden="true" focusable="false">
                <circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>
              </svg><span>Inspect</span>
            </button>}
          </div>}
        </div>;
}
