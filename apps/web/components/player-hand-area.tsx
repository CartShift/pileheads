"use client";
import { useEffect, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import type { Card, Move } from "../lib/engine";
import type { RoomGame } from "../lib/room";
import { PlayingCard, type DeckTheme } from "./card-view";
import { holdsLastCard } from "./opponents-strip";
import { canExtendSelection, getCardAvailability } from "../lib/card-availability";
export type HandSort = "dealt" | "asc" | "desc";
export default function PlayerHandArea({g, current, theme: deckTheme, ready, active, stage, canBridge, clickBlind, selection, swap, chooseCard, chooseSweptCards, playCardDirect, dragCardsFor, canDragToPile, onSpecial, specialEnabled, busy, onClear, onSort, handSort, handStageRef, handCount, handLayout, handRows, handColumns, handStep, handCards, lastRowShift, swapHand, reactionMs, reactionKey}: {
  g: RoomGame; current: RoomGame["players"][number]; theme: DeckTheme; ready: boolean;
  active: boolean; stage: "hand" | "up" | "down" | "out"; canBridge: (card: Card) => boolean;
  clickBlind: (index: number) => void; selection: number[];
  swap: (card: Card, zone: "hand" | "up") => void; chooseCard: (card: Card) => void;
  chooseSweptCards: (anchor:Card,ids:number[])=>void;
  playCardDirect: (card: Card) => void; dragCardsFor: (card: Card) => Card[]; canDragToPile:(card:Card)=>boolean;
  onSpecial:(move:Move)=>void; specialEnabled:boolean; busy:boolean; onClear: () => void; onSort: () => void;
  handSort: HandSort; handStageRef: RefObject<HTMLDivElement | null>; handCount: number;
  handLayout: CSSProperties; handRows: number; handColumns: number; handStep: number; handCards: Card[];
  lastRowShift: number; swapHand: number | null; reactionMs?:number; reactionKey?:string;
}) {
  // A long hand starts compact: every card is on screen and can be dragged.
  // Spread is the player's choice, because its rows scroll.
  const [spread,setSpread]=useState(false);
  const expanded=spread && handCount>=9;
  useEffect(()=>{if(handCount<9)setSpread(false);},[handCount]);
  // The engine supplies one exact group per interrupt. Prefer the last
  // visible matching card, so a fanned hand cannot hide its action.
  const visible=[...current.up,...handCards];
  const opportunities=specialEnabled&&g.phase==="play"&&!g.pendingDump&&!g.pendingCounter?[
    ...g.followup.slice(0,1).map(move=>({kind:"snap" as const,move})),
    ...g.slam.slice(0,1).map(move=>({kind:"slam" as const,move}))
  ]:[];
  const claimed=new Set<number>();
  const anchors=opportunities.map(op=>{
    const candidates=visible.filter(card=>op.move.ids?.includes(card.id));
    const anchor=candidates.findLast(card=>!claimed.has(card.id))??candidates.at(-1);
    if(anchor)claimed.add(anchor.id);
    return {...op,anchor:anchor?.id};
  });
  const quickPlay=(card:Card)=>g.phase==="play"&&canDragToPile(card)?()=>playCardDirect(card):undefined;
  const lastCard=g.phase==="play"&&holdsLastCard(g,current);
  const specialProps=(card:Card)=>({
    reactionMs,reactionKey,
    specialGroup:opportunities.filter(op=>op.move.ids?.includes(card.id)).map(op=>op.kind).join(" ")||undefined,
    specialActions:anchors.filter(op=>op.anchor===card.id).map(op=>({
      kind:op.kind,count:op.move.ids?.length??1,disabled:busy,activate:()=>onSpecial(op.move)
    }))
  });
  const interactionLocked=busy||!specialEnabled;
  const gestureKey=`${g.moves}:${g.turn}:${g.phase}:${stage}:${active}:${expanded}:${handSort}:${interactionLocked}`;
  return <div className="player-zones" data-active-zone={stage} aria-busy={busy||undefined} aria-label={g.phase==="play"?stage==="hand"?"Stage 1 of 3: hand cards":stage==="up"?"Stage 2 of 3: face-up cards":stage==="down"?"Stage 3 of 3: blind cards":"All cards cleared":undefined}>
          <div className="zone-heading">
            <strong>{g.phase === "setup" ? "Face-up cards" : stage === "down" ? "Blind cards" : "On the table"}{g.phase==="play"&&(stage==="up"||stage==="down")&&<b className="arena-stage-number" aria-hidden="true">{lastCard?"Last card!":stage==="up"?"Play these now":"Flip one"}</b>}</strong>
            <span>{g.phase === "setup" ? `${current.downCount} blind underneath` : `${current.up.length} ${current.up.length===1?"card":"cards"} · ${current.downCount} blind`}</span>
          </div>
          <div className="faceup-row">
            {Array.from({ length: Math.max(current.up.length, current.downCount) }, (_, index) => {
              const upCard = current.up[index];
              const canUp = !!upCard && (g.phase === "setup" ? !ready : active &&
                (stage === "up" || canBridge(upCard)));
              const upAvailability = upCard ? getCardAvailability(g, active, upCard.id) : "neutral";
              return <div className="faceup-pair" key={index}>
                {index < current.downCount && <div className="blind-under">
                  <PlayingCard hidden theme={deckTheme} interactionLocked={interactionLocked} description={`Flip face-down card ${index + 1} of ${current.downCount}`} onClick={stage === "down" && active ? () => clickBlind(index) : undefined} />
                </div>}
                {upCard && <div className="visible-up">
                  <PlayingCard card={upCard} theme={deckTheme} interactionLocked={interactionLocked} selected={selection.includes(upCard.id)} {...specialProps(upCard)}
                    availability={upAvailability === "blocked" && !canUp ? "neutral" : upAvailability}
                    extendsSelection={canExtendSelection(g,active,selection,upCard.id)}
                    onClick={canUp ? () => g.phase === "setup" ? swap(upCard, "up") : chooseCard(upCard) : undefined}
                    gestureKey={gestureKey}
                    onSwipeSelect={canUp&&g.phase==="play"?ids=>chooseSweptCards(upCard,ids):undefined}
                    onQuickPlay={canUp?quickPlay(upCard):undefined}
                    canDrop={canDragToPile(upCard)}
                    dragCards={canUp && g.phase === "play" ? dragCardsFor(upCard) : undefined}
                    onDrop={canUp && g.phase === "play" ? () => playCardDirect(upCard) : undefined} />
                </div>}
              </div>;
            })}
          </div>
          <div className="zone-heading hand-heading"><strong>In hand · {current.handCount}{g.phase==="play"&&stage==="hand"&&<b className="arena-stage-number" aria-hidden="true">{lastCard?"Last card!":"Play first"}</b>}</strong>
            <span className="hand-utilities">
              {handCount>=9 && <button type="button" className="hand-tool" aria-label="Spread hand"
                aria-pressed={expanded} onClick={()=>setSpread(value=>!value)}>{expanded?"Compact":"Spread"}</button>}
              {selection.length > 0 && <button type="button" className="hand-tool"
                onClick={onClear}>
                Clear {selection.length}
              </button>}
              {g.phase !== "setup" &&
                <button type="button" className="hand-tool" aria-label="Sort hand"
                  aria-description={handSort === "dealt" ? "Current order: dealt. Sort lowest first." : handSort === "asc" ? "Current order: lowest first. Sort highest first." : "Current order: highest first. Restore dealt order."}
                  onClick={onSort}>
                  Sort {handSort === "dealt" ? "↑" : handSort === "asc" ? "↓" : "↺"}
                </button>}
            </span></div>
          <div className={`hand-stage${expanded?" is-spread":""}`} ref={handStageRef}
            role="group" data-card-stage={stage} aria-label={`Your hand, ${current.handCount} ${current.handCount===1?"card":"cards"}`}>
            <div className={`player-hand ${handCount ? expanded ? "is-spread" : "is-adaptive" : "is-empty"}`}
              style={handCount && !expanded ? handLayout : undefined} data-hand-rows={handRows}
              data-hand-columns={handColumns} data-fan={!expanded&&handCount>=2&&handCount<=5&&handRows===1}>
              {handCards.map((card, index) =>
                <PlayingCard key={card.id} card={card} interactionLocked={interactionLocked} {...specialProps(card)}
                  coveredFrom={!expanded && (index + 1) % handColumns !== 0 && index < handCount - 1 ? handStep : undefined}
                  offsetX={!expanded && lastRowShift && Math.floor(index / handColumns) === handRows - 1 ? lastRowShift : 0}
                  theme={deckTheme} selected={selection.includes(card.id) || swapHand === card.id}
                  availability={getCardAvailability(g, active, card.id)}
                  extendsSelection={canExtendSelection(g,active,selection,card.id)}
                  onClick={g.phase === "setup" ? (!ready ? () => swap(card, "hand") : undefined) :
                    (active || g.followup.length > 0) && stage === "hand" ? () => chooseCard(card) : undefined}
                  gestureKey={gestureKey}
                  onSwipeSelect={g.phase==="play"&&(active||g.followup.length>0)&&stage==="hand"?ids=>chooseSweptCards(card,ids):undefined}
                  onQuickPlay={stage==="hand"?quickPlay(card):undefined}
                  canDrop={canDragToPile(card)}
                  dragCards={!expanded && active && stage === "hand" ? dragCardsFor(card) : undefined}
                  onDrop={!expanded && active && stage === "hand" ? () => playCardDirect(card) : undefined} />)}
              {!current.handCount && <span className="hand-placeholder">No cards in hand</span>}
            </div>
          </div>
        </div>;
}
