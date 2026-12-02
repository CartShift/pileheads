"use client";
import { InkGlyph, RoundMomentArt } from "./game-art";
import type { RoomGame } from "../lib/room";
import { PlayingCard, type DeckTheme } from "./card-view";
export default function CenterBoard({g, theme: deckTheme, canPlay, canTake, mustTake, active, selectedCount, busy, playSelected, takePile, freshBlindMove, rule, onInspect}: {
  g: RoomGame; theme: DeckTheme; canPlay: boolean; canTake:boolean; mustTake:boolean; active:boolean; selectedCount:number; busy: boolean;
  playSelected: () => void; takePile:()=>void; freshBlindMove: number | null; rule: string; onInspect: () => void;
}) {
  // Selecting a legal group changes the pile to a tap-to-play target.
  // Clear the selection to voluntarily collect instead. Dragging still uses
  // the same drop target and engine-provided legal move groups.
  const offerPlay=active&&canPlay&&selectedCount>0;
  const offerTake=active&&canTake&&!offerPlay;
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
            <span className="pile-title"><span className="game-art-pile-stack" aria-hidden="true"/>Draw</span>
            <div className="pile-slot">
              <RoundMomentArt kind="deal" className="game-art-deal"/>
              {g.stockCount > 0 ? <PlayingCard hidden theme={deckTheme} /> : <div className="slot-empty">Empty</div>}
              {g.stockCount > 1 && <span className="stack-depth" />}
            </div>
            <span className="pile-counter">{g.stockCount} cards</span>
          </div>
          <div className="pile-zone is-main" data-pile-kind="played" data-pile-size={g.pile.length}>
            <span className="pile-title">The pile</span>
            <div className={"pile-slot played " + (offerPlay && !busy ? "is-drop-ready" : "")}
              data-drop-target="pile" data-pile-action={offerPlay?"play":offerTake?"take":"none"}>
              {visiblePile.map((card, i) => <div key={card.id} data-pile-top={i===visiblePile.length-1?"true":undefined}
                  className={"pile-layer" + (freshBlindMove === g.moves && g.pile.at(-1)?.id === card.id ? " is-blind-reveal" : "")} style={{ transform: stackPose(i,card.id) }}>
                  <PlayingCard card={card} theme={deckTheme} />
                </div>)}
              {!g.pile.length && <div className="slot-empty city-pile-empty"><svg viewBox="0 0 48 36" aria-hidden="true" focusable="false"><path d="M3 7l12 9L24 2l9 14L45 7l-6 24H9z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><path d="M10 26h28" stroke="currentColor" strokeWidth="2"/></svg><span>Pile clear</span></div>}
              {offerPlay?<button type="button" className="pile-direct-action pile-play-action" data-hotkey="play"
                disabled={busy} onClick={()=>playSelected()}><span>Play cards ({selectedCount})</span></button>:
                offerTake&&mustTake?<button type="button" className="pile-direct-action pile-take-action pile-take-required" data-hotkey="take"
                  disabled={busy} onClick={takePile}><span>Take pile</span></button>:null}
            </div>
            <span className="pile-rule-marker" data-rule={g.limit?.type ?? "open"} aria-label={rule}>{g.limit?.type==="under"&&<InkGlyph kind="under" className="game-art-rule-glyph"/>}{g.limit?.type === "under" ? (g.ruleSet==="under-five"?"1–5":"1–4") : g.limit?.type === "min" ? "≥ " + g.limit.value : "Any rank"}</span>
              <span className="pile-counter">{g.pile.length} cards</span>
             <div className="pile-side-actions">
              {offerTake&&!mustTake&&<button type="button" className="pile-take-optional" data-hotkey="take" disabled={busy} onClick={takePile}>Take pile</button>}
              <button type="button" className="react-pile-inspect" disabled={!g.pile.length}
               onClick={() => onInspect()}>Inspect pile</button>
             </div>
          </div>
          <div className="pile-zone" data-pile-kind="ashes" data-ashes={g.ashesCount>0?"present":"empty"}>
            <span className="pile-title">Burned</span>
            <div className="pile-slot burned"><span className="burn-mark" aria-hidden="true"><svg viewBox="0 0 48 56" focusable="false"><path d="M26 3c3 14-8 18-3 27 3-4 8-7 11-13 8 8 12 16 10 24-2 9-10 13-20 13C12 54 4 46 4 35c0-10 7-17 12-24-1 9 2 12 4 13 3-7 6-14 6-21z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/><path d="M25 35c6 7 6 12 0 15-7-2-9-8 0-15z" fill="currentColor"/></svg></span></div>
            <span className="pile-counter">{g.ashesCount} removed</span>
          </div>
        </div>;
}
