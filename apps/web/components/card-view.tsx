"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Card } from "../lib/engine";
import { availabilityDescription, type CardAvailability } from "../lib/card-availability";
export const CardRuleSetContext = createContext<"original" | "under-five">("under-five");
export type DeckTheme = "refined" | "characters" | "original";
export const ACTIONS = ["reset", "ghost", "under", "skip", "burn", "dump"];
export const ACTION_DESCRIPTIONS: Record<string, string> = {
  reset: "Any number can follow", ghost: "Keep the current restriction",
  under: "Next number must be 1–4", skip: "Skip one active player per SKIP played",
  burn: "Burn the pile and play again", dump: "Give the pile to any opponent; they can counter with their own DUMP"
};
export const cardLabel = (card: Card, ruleSet: "original" | "under-five" = "original") => card.kind === "number" ? (ruleSet==="under-five"&&card.rank===5?"5 DOWN: next number must be 1–5":`Number ${card.rank}`) :
  `${card.action?.toUpperCase()}: ${ACTION_DESCRIPTIONS[card.action || ""]}`;

export function PlayingCard({ card, hidden = false, selected = false, small = false, onClick, onDrop, onQuickPlay, disabled = false, interactionLocked = false, theme = "refined",
  description, offsetX = 0, coveredFrom, availability = "neutral", extendsSelection = false, dragCards, onSwipeSelect, gestureKey, canDrop=true, specialGroup, specialActions=[], reactionMs, reactionKey }: {
  card?: Card; hidden?: boolean; selected?: boolean; small?: boolean; theme?: DeckTheme;
  onClick?: () => void; onDrop?: () => void; onQuickPlay?: () => void; disabled?: boolean; interactionLocked?: boolean; description?: string; offsetX?: number; coveredFrom?: number; availability?: CardAvailability; extendsSelection?: boolean; dragCards?: Card[]; onSwipeSelect?: (ids:number[])=>void; gestureKey?: string; canDrop?:boolean;
  specialGroup?:string; reactionMs?:number; reactionKey?:string; specialActions?:{kind:"snap"|"slam";count:number;disabled:boolean;activate:()=>void}[];
}) {
  const ruleSet=useContext(CardRuleSetContext);
  const index = !hidden && card
    ? card.kind === "number" ? (card.rank || 1) - 1 : 10 + ACTIONS.indexOf(card.action || "")
    : -1;
  const gesture = useRef<{id:number; x:number; y:number; moved:boolean; target:HTMLButtonElement;
    mode:"pending"|"sweep"|"lift"|"ignore"; lastX:number; lastY:number; visited:Map<number,HTMLElement>; cards:Card[]; zone:Element|null; key?:string; width:number; tilt:number} | null>(null);
  const blockClick = useRef(false);
  type LiftFrame={x:number;y:number;touch:boolean;cards:Card[];width:number;tilt:number;overPile:boolean};
  const [floating, setFloating] = useState<LiftFrame|null>(null);
  const pendingLift=useRef<LiftFrame|null>(null);
  const liftFrame=useRef<number|null>(null);
  function clearLiftFrame(){
    if(liftFrame.current!==null)cancelAnimationFrame(liftFrame.current);
    liftFrame.current=null;pendingLift.current=null;
  }
  function queueLift(next:LiftFrame){
    // Coalesce high-rate pointer events into a single display-frame update.
    // The final drop still uses the real pointerup position, never a preview.
    pendingLift.current=next;
    if(liftFrame.current!==null)return;
    liftFrame.current=requestAnimationFrame(()=>{
      liftFrame.current=null;
      const frame=pendingLift.current;pendingLift.current=null;
      if(frame&&gesture.current?.mode==="lift")setFloating(frame);
    });
  }
  useEffect(()=>()=>{
    // A committed remote move can remove the anchor while a sweep is active.
    // The remaining cards must never retain stale preview marks.
    const start=gesture.current;
    gesture.current=null;
    clearLiftFrame();
    if(start)clearSweep(start);
  },[]);
  function clearSweep(start:NonNullable<typeof gesture.current>) {
    start.visited.forEach(el=>el.removeAttribute("data-sweep-preview"));
  }
  function cancelGesture() {
    const start=gesture.current;
    if(!start)return;
    gesture.current=null;
    clearLiftFrame();
    clearSweep(start);
    setFloating(null);
    if(start.moved)blockClick.current=true;
    try {
      if(start.target.hasPointerCapture(start.id))start.target.releasePointerCapture(start.id);
    }catch{}
  }
  useEffect(()=>{
    // A turn change, disabled card or hidden page must settle an active drag.
    if((!onDrop&&!onSwipeSelect)||disabled||interactionLocked)cancelGesture();
  },[!!onDrop,!!onSwipeSelect,disabled,interactionLocked]);
  useEffect(()=>{cancelGesture();},[gestureKey]);
  useEffect(()=>{
    if((!onDrop&&!onSwipeSelect)||disabled||interactionLocked)return;
    const hidden=()=>{if(document.visibilityState==="hidden")cancelGesture();};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&gesture.current){event.preventDefault();cancelGesture();}};
    window.addEventListener("blur",cancelGesture);
    document.addEventListener("visibilitychange",hidden);
    document.addEventListener("keydown",escape,true);
    return ()=>{
      window.removeEventListener("blur",cancelGesture);
      document.removeEventListener("visibilitychange",hidden);
      document.removeEventListener("keydown",escape,true);
    };
  },[!!onDrop,!!onSwipeSelect,disabled,interactionLocked]);
  function pointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || interactionLocked || e.button !== 0 || !e.isPrimary || gesture.current) return;
    blockClick.current = false;
    if (!onDrop && !(onSwipeSelect&&e.pointerType==="touch")) return;
    gesture.current = {id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:e.currentTarget,
      mode:"pending",lastX:e.clientX,lastY:e.clientY,visited:new Map(),cards:dragCards?.length?dragCards:card?[card]:[],
      zone:e.currentTarget.closest(".player-hand, .faceup-row"),key:gestureKey,
      width:e.currentTarget.closest(".playing-card")?.getBoundingClientRect().width??76,tilt:0};
    try { e.currentTarget.setPointerCapture(e.pointerId); }
    catch { gesture.current=null; }
  }
  function pointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (!start || start.id!==e.pointerId) return;
    if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) <
        (e.pointerType === "touch" ? 12 : 8)) return;
    if(start.key!==gestureKey){cancelGesture();return;}
    if(start.mode==="pending"){
      const dx=e.clientX-start.x,dy=e.clientY-start.y,bounds=start.zone?.getBoundingClientRect();
      const within=!!bounds&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom;
      start.mode=e.pointerType==="touch"&&onSwipeSelect&&within&&Math.abs(dx)>Math.abs(dy)*1.25?"sweep":onDrop?"lift":"ignore";
      start.moved=true;
    }
    if(start.mode==="sweep"){
      // Preview matching cards without changing layout while hit-testing the
      // captured path. Commit the group once, on release; cancellation is inert.
      const face=card?.kind==="number"?`n:${card.rank}`:`a:${card?.action}`;
      const visit=(el:HTMLElement|null)=>{
        if(!el||!start.zone?.contains(el)||el.dataset.cardFace!==face)return;
        const id=Number(el.dataset.cardId);
        if(!Number.isInteger(id)||start.visited.has(id))return;
        start.visited.set(id,el);el.setAttribute("data-sweep-preview","true");
      };
      visit(start.target.closest<HTMLElement>(".playing-card[data-card-id]"));
      const dx=e.clientX-start.lastX,dy=e.clientY-start.lastY;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
      for(let i=1;i<=steps;i++)visit(document.elementFromPoint(start.lastX+dx*i/steps,start.lastY+dy*i/steps)?.closest<HTMLElement>(".playing-card.is-interactive[data-card-id]")??null);
      start.lastX=e.clientX;start.lastY=e.clientY;
      return;
    }
    if(start.mode==="lift"){
      const delta=e.clientX-start.lastX;
      start.tilt=start.tilt*.65+Math.max(-8,Math.min(8,delta*.22))*.35;
      start.lastX=e.clientX;start.lastY=e.clientY;
      const overPile=!!document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop-target="pile"]');
      queueLift({x:e.clientX,y:e.clientY,touch:e.pointerType==="touch",cards:start.cards,width:start.width,tilt:start.tilt,overPile});
    }
  }
  function pointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (!start || start.id!==e.pointerId) return;
    gesture.current = null; clearLiftFrame();setFloating(null);clearSweep(start);
    if (!start.moved) return;
    // Touch-generated clicks can arrive after a timer. The next pointerdown
    // resets suppression; keyboard activation is unaffected.
    blockClick.current = true;
    if(start.key!==gestureKey||interactionLocked)return;
    if(start.mode==="sweep"&&start.visited.size)onSwipeSelect?.([...start.visited.keys()]);
    if(start.mode==="lift"&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop-target="pile"]'))onDrop?.();
  }
  function artStyle(artIndex: number): CSSProperties {
    if(ruleSet==="under-five"&&artIndex===4)return {backgroundImage:"url(/experimental/pileheads-under-five.webp)",backgroundSize:"100% 100%",backgroundPosition:"center",backgroundRepeat:"no-repeat"};
    return artIndex >= 0 ? {backgroundPosition: `${(artIndex % 4) * 100 / 3}% ${Math.floor(artIndex / 4) * 100 / 3}%`} : {};
  }
  const faceStyle = artStyle(index);
  const group = floating && floating.cards.length > 1 ? floating.cards : null;
  return (
    <div
      className={`playing-card theme-${theme} ${hidden ? "is-back" : ""} ${selected ? "is-selected" : ""} ${floating ? "is-dragging" : ""} ${small ? "is-small" : ""} ${onClick && !disabled && !interactionLocked ? "is-interactive" : ""}`}
      role={!hidden&&card&&(!onClick||disabled)&&!specialActions.length?"img":undefined}
      aria-label={!hidden&&card&&(!onClick||disabled)&&!specialActions.length?description||cardLabel(card,ruleSet):undefined}
      data-card-id={card?.id}
      data-card-face={card&&!hidden?(card.kind==="number"?`n:${card.rank}`:`a:${card.action}`):undefined}
      data-drag-count={floating ? group?.length ?? 1 : undefined}
      data-special-group={!hidden?specialGroup:undefined}
      data-special-anchor={!hidden&&specialActions.length?specialActions.map(a=>a.kind).join(" "):undefined}
      data-availability={hidden ? "neutral" : availability}
      data-extends-selection={!hidden && extendsSelection ? "true" : undefined}
      data-covered={coveredFrom!==undefined?"true":undefined}
      style={{left:offsetX||undefined,...(coveredFrom!==undefined?{"--card-strip":coveredFrom+"px"}:{})} as CSSProperties}>
      <div aria-hidden="true" className="card-art" style={faceStyle} />
      {!hidden && availability !== "neutral" && !specialGroup && <span className="card-availability-mark" aria-hidden="true">
        {availability === "playable" ? extendsSelection ? "+" : "✓" : availability === "blocked" ? "×" : availability === "snap" ? "SNAP" : availability === "slam" ? "SLAM" : "S/S"}
      </span>}
      {onClick && !disabled ? (
        <button type="button" className="card-hit"
          aria-label={description || (hidden ? "Flip a face-down card" : card ? cardLabel(card,ruleSet) : "Card")}
          aria-pressed={selected}
          aria-disabled={interactionLocked||undefined}
          aria-description={!hidden && availability !== "neutral" ? (extendsSelection ? "Can join your selected legal group." : availabilityDescription[availability]) : undefined}
          title={!hidden && availability !== "neutral" ? (extendsSelection ? "Can join your selected legal group." : availabilityDescription[availability]) : undefined}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={e => { if(gesture.current?.id===e.pointerId)cancelGesture(); }}
          onLostPointerCapture={e => { if(gesture.current?.id===e.pointerId)cancelGesture(); }}
          onClick={e => {
            if(interactionLocked){e.preventDefault();return;}
            if (blockClick.current && e.detail !== 0) {
              blockClick.current = false; e.preventDefault(); return;
            }
            blockClick.current = false;
            onClick();
          }}
          onDoubleClick={()=>{if(!interactionLocked)onQuickPlay?.();}} />
      ) : null}
      {!hidden&&specialActions.length>0&&<div className="card-special-actions">
        {specialActions.map(action=><button type="button" key={action.kind}
          className={"card-special-action "+action.kind+"-button"} data-hotkey={action.kind}
          aria-label={action.kind.toUpperCase()} aria-description={`Play ${action.count} matching ${action.count===1?"card":"cards"} using ${action.kind.toUpperCase()}.`}
          disabled={action.disabled} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();action.activate();}}>
          <span aria-hidden="true" className="card-special-sigil">{action.kind==="snap"?"✦":"✹"}</span>
          {action.kind.toUpperCase()}{action.count>1&&<small aria-hidden="true">×{action.count}</small>}
          {reactionMs!==undefined&&<i key={reactionKey} className="card-special-timer" aria-hidden="true" style={{animationDuration:reactionMs+"ms"}}/>}
        </button>)}
      </div>}
      {floating && createPortal(
        <div className={"drag-ghost theme-" + theme + (floating.touch ? " is-touch" : "") + (group ? " is-group" : "")}
          style={{left:floating.x,top:floating.y,width:floating.width,"--drag-tilt":floating.tilt+"deg"} as CSSProperties}
          aria-hidden="true" data-card-count={group?.length ?? 1}
          data-pile-hover={floating.overPile?(canDrop?"legal":"blocked"):undefined}>
          {group ? group.map((member,i) => {
            const offset = i - (group.length - 1) / 2;
            const spacing = Math.min(20, 72 / Math.max(1,group.length - 1));
            const artIndex = member.kind === "number" ? (member.rank || 1) - 1 : 10 + ACTIONS.indexOf(member.action || "");
            return <div key={member.id} className="drag-group-card" style={{transform:`translateX(${offset * spacing}px) rotate(${offset * 4}deg)`}}>
              <div className="card-art" style={artStyle(artIndex)} />
            </div>;
          }) : <div className="card-art" style={faceStyle} />}
        </div>, document.body)}
    </div>
  );
}

