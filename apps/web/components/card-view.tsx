"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Card } from "../lib/engine";
import { availabilityDescription, type CardAvailability } from "../lib/card-availability";
export type DeckTheme = "refined" | "characters" | "original";
export const ACTIONS = ["reset", "ghost", "under", "skip", "burn", "dump"];
export const ACTION_DESCRIPTIONS: Record<string, string> = {
  reset: "Any number can follow", ghost: "Keep the current restriction",
  under: "Next number must be 1–4", skip: "Skip the next player's turn",
  burn: "Burn the pile and play again", dump: "Give the pile to any opponent; they can counter with their own DUMP"
};
export const cardLabel = (card: Card) => card.kind === "number" ? `Number ${card.rank}` :
  `${card.action?.toUpperCase()}: ${ACTION_DESCRIPTIONS[card.action || ""]}`;

export function PlayingCard({ card, hidden = false, selected = false, small = false, onClick, onDrop, disabled = false, theme = "refined",
  description, offsetX = 0, availability = "neutral", extendsSelection = false, onSwipeSelect, dragCards, gestureKey }: {
  card?: Card; hidden?: boolean; selected?: boolean; small?: boolean; theme?: DeckTheme;
  onClick?: () => void; onDrop?: () => void; disabled?: boolean; description?: string; offsetX?: number; availability?: CardAvailability; extendsSelection?: boolean;
  onSwipeSelect?: (ids: number[]) => void; dragCards?: Card[]; gestureKey?: string;
}) {
  const index = !hidden && card
    ? card.kind === "number" ? (card.rank || 1) - 1 : 10 + ACTIONS.indexOf(card.action || "")
    : -1;
  const gesture = useRef<{id:number; x:number; y:number; moved:boolean; target:HTMLButtonElement; mode:"pending"|"sweep"|"lift"; lastX:number; lastY:number; visited:Set<number>; cards:Card[]} | null>(null);
  const blockClick = useRef(false);
  const [floating, setFloating] = useState<{x: number; y: number; touch: boolean; cards:Card[]} | null>(null);
  function cancelGesture() {
    const start=gesture.current;
    if(!start)return;
    gesture.current=null;
    setFloating(null);
    if(start.moved)blockClick.current=true;
    try {
      if(start.target.hasPointerCapture(start.id))start.target.releasePointerCapture(start.id);
    }catch{}
  }
  useEffect(()=>{
    // A turn change, disabled card or hidden page must settle an active drag.
    if(!onDrop&&!onSwipeSelect||disabled)cancelGesture();
  },[!!onDrop,!!onSwipeSelect,disabled]);
  useEffect(()=>{cancelGesture();},[gestureKey]);
  useEffect(()=>{
    if((!onDrop&&!onSwipeSelect)||disabled)return;
    const hidden=()=>{if(document.visibilityState==="hidden")cancelGesture();};
    window.addEventListener("blur",cancelGesture);
    document.addEventListener("visibilitychange",hidden);
    return ()=>{
      window.removeEventListener("blur",cancelGesture);
      document.removeEventListener("visibilitychange",hidden);
    };
  },[!!onDrop,!!onSwipeSelect,disabled]);
  function pointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || e.button !== 0 || !e.isPrimary || gesture.current) return;
    blockClick.current = false;
    if (!onDrop && !(onSwipeSelect && e.pointerType === "touch")) return;
    gesture.current = { id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:e.currentTarget,
      mode:"pending",lastX:e.clientX,lastY:e.clientY,visited:new Set(),cards:dragCards?.length ? dragCards : card ? [card] : [] };
    try { e.currentTarget.setPointerCapture(e.pointerId); }
    catch { gesture.current=null; }
  }
  function pointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (!start || start.id!==e.pointerId) return;
    if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) <
        (e.pointerType === "touch" ? 12 : 8)) return;
    const zone=start.target.closest(".player-hand, .faceup-row");
    if(start.mode==="pending"){
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      const bounds=zone?.getBoundingClientRect();
      const within=!!bounds && e.clientY>=bounds.top && e.clientY<=bounds.bottom;
      if(e.pointerType==="touch" && onSwipeSelect && within && Math.abs(dx)>Math.abs(dy)*1.25){
        start.mode="sweep";
      }else if(onDrop){start.mode="lift";}
      else {start.moved=true;return;}
      start.moved=true;
    }
    if(start.mode==="sweep"){
      // Pointer capture keeps events on the originating button. Hit-test the
      // physical path instead, sampling between events to catch narrow cards.
      const ids:number[]=[];
      const visit=(id:number)=>{if(!start.visited.has(id)){start.visited.add(id);ids.push(id);}};
      if(card)visit(card.id);
      const dx=e.clientX-start.lastX,dy=e.clientY-start.lastY;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));
      for(let i=1;i<=steps;i++){
        const hit=document.elementFromPoint(start.lastX+dx*i/steps,start.lastY+dy*i/steps)
          ?.closest<HTMLElement>(".playing-card.is-interactive[data-card-id]");
        if(hit && zone?.contains(hit))visit(Number(hit.dataset.cardId));
      }
      start.lastX=e.clientX;start.lastY=e.clientY;
      if(ids.length)onSwipeSelect?.(ids);
      return;
    }
    setFloating({ x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", cards:start.cards });
  }
  function pointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (!start || start.id!==e.pointerId) return;
    gesture.current = null; setFloating(null);
    if (!start.moved) return;
    // Suppress only the click generated by the captured drag.
    blockClick.current = true;
    // Keep suppression until the corresponding click or the next pointerdown.
    // Touch-generated clicks may be dispatched after a timer on mobile.
    if (start.mode==="lift" && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop-target="pile"]'))
      onDrop?.();
  }
  const faceStyle: CSSProperties = index >= 0 ? {
    backgroundPosition: `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`
  } : {};
  return (
    <div
      className={`playing-card theme-${theme} ${hidden ? "is-back" : ""} ${selected ? "is-selected" : ""} ${floating ? "is-dragging" : ""} ${small ? "is-small" : ""} ${onClick && !disabled ? "is-interactive" : ""}`}
      data-card-id={card?.id}
      data-group-lift={floating && floating.cards.length>1 ? "true" : undefined}
      data-availability={hidden ? "neutral" : availability}
      data-extends-selection={!hidden && extendsSelection ? "true" : undefined}
      style={offsetX ? {left: offsetX} : undefined}>
      <div aria-hidden="true" className="card-art" style={faceStyle} />
      {!hidden && availability !== "neutral" && <span className="card-availability-mark" aria-hidden="true">
        {availability === "playable" ? extendsSelection ? "+" : "✓" : availability === "blocked" ? "×" : availability === "snap" ? "SNAP" : availability === "slam" ? "SLAM" : "S/S"}
      </span>}
      {onClick && !disabled ? (
        <button type="button" className="card-hit"
          aria-label={description || (hidden ? "Flip a face-down card" : card ? cardLabel(card) : "Card")}
          aria-pressed={selected}
          aria-description={!hidden && availability !== "neutral" ? (extendsSelection ? "Can join your selected legal group." : availabilityDescription[availability]) : undefined}
          title={!hidden && availability !== "neutral" ? (extendsSelection ? "Can join your selected legal group." : availabilityDescription[availability]) : undefined}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={e => { if(gesture.current?.id===e.pointerId)cancelGesture(); }}
          onLostPointerCapture={e => { if(gesture.current?.id===e.pointerId)cancelGesture(); }}
          onClick={e => {
            if (blockClick.current && e.detail !== 0) {
              blockClick.current = false; e.preventDefault(); return;
            }
            blockClick.current = false;
            onClick();
          }} />
      ) : null}
      {floating && createPortal(
        <>{floating.cards.map((lifted,i)=>{
          const art=lifted.kind==="number" ? (lifted.rank||1)-1 : 10+ACTIONS.indexOf(lifted.action||"");
          const offset=i-(floating.cards.length-1)/2;
          return <div key={lifted.id} className={"drag-ghost theme-" + theme + (floating.touch ? " is-touch" : "")}
            style={{left:floating.x+offset*27,top:floating.y+Math.abs(offset)*4,rotate:`${offset*4}deg`}} aria-hidden="true">
            <div className="card-art" style={{backgroundPosition:`${(art%4)*100/3}% ${Math.floor(art/4)*100/3}%`}} />
          </div>;
        })}</>, document.body)}
    </div>
  );
}

