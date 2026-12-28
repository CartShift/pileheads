"use client";
import type { Card } from "../lib/engine";
import type { Room, RoomGame, Reaction } from "../lib/room";
import { useContext } from "react";
import { ACTIONS, CardRuleSetContext, cardLabel, type DeckTheme } from "./card-view";
/** Public counts only: one card left and nothing to draw. */
export const holdsLastCard=(g:RoomGame,p:RoomGame["players"][number])=>
  !p.out&&g.stockCount===0&&p.handCount+p.up.length+p.downCount===1;
function PlayerPosition({ name, seat, active, self, out, handCount, up, downCount, presence, setupState, botIndex, reaction, character, talk, covered=false, lastCard=false, theme, targetable = false, onTarget, onInspect }: {
  name: string; seat: number; active: boolean; self: boolean; out: boolean;
  handCount: number; up: Card[]; downCount: number; presence?: string; setupState?:"empty"|"bot"|"ready"|"arranging"; botIndex:number; reaction?: string; character?:string; talk?:string; covered?:boolean; lastCard?: boolean; theme: DeckTheme;
  targetable?: boolean; onTarget?: () => void; onInspect?: () => void;
}) {
  const ruleSet=useContext(CardRuleSetContext);
  const botCharacter=character??(botIndex>=0?["hero","chef","skater","zen"][botIndex%4]:undefined);
  // Only public counts reach this fan. Large hands use a representative stack.
  const fanSize=Math.min(7,handCount);
  const initial=Array.from(name.trim())[0]?.toUpperCase()||"?";
  return <div className={`opponent-seat theme-${theme} ${active ? "seat-active" : ""} ${out ? "seat-out" : ""} ${targetable ? "is-dump-target" : ""}`}
    data-seat={seat} data-ai={character} data-setup-state={setupState} role={targetable ? "button" : undefined} tabIndex={targetable ? 0 : undefined}
    onClick={targetable ? onTarget : undefined}
    onKeyDown={targetable ? event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if(!event.repeat)onTarget?.(); }
    } : undefined}
    aria-label={targetable ? `Send the pile to ${name}` : setupState==="empty"?"Empty player seat":`${name}${character?", AI":""}: ${handCount} in hand, ${up.length} face-up, ${downCount} face-down`}>
    <div className="seat-heading">
      <span className="avatar" data-bot-character={botCharacter} data-human={botIndex<0?"true":undefined} aria-hidden="true">{setupState==="empty"?"+":self?"Y":character?name[0]:botIndex>=0?String(botIndex+1):initial}</span>
      <div><strong>{setupState==="empty"?"Open seat":name}{character&&<abbr className="ai-tag" title="Computer player">AI</abbr>}</strong><small>{out ? "Finished" : setupState==="empty"?"Awaiting invite":covered?"AI covering":presence === "offline" ? "Offline" :
          presence === "away" ? "Away" : setupState==="bot"||setupState==="ready"?"Ready":setupState==="arranging"?"Arranging":active?"Playing":null}</small></div>
      {active && <span className="turn-dot" aria-label="Current turn" />}
      {lastCard && <b className="last-card-badge">Last card!</b>}
      {talk && <span className="seat-talk" role="status">{talk}</span>}
      {reaction && <span className="seat-reaction" role="status">{reaction}</span>}
    </div>
    {setupState!=="empty" && !out && <div className="opponent-card-stack"
      role="img" aria-label={name+": "+handCount+" in hand"}>
      {Array.from({length:fanSize},(_,i)=>{
        const offset=i-(fanSize-1)/2;
        return <span className="hand-back" aria-hidden="true" key={i}
          style={{transform:`translateY(${Math.abs(offset)*0.6}px) rotate(${offset*6}deg)`}}/>;
      })}
      <span className="hand-stack-count">{handCount}</span>
      {!targetable && up.length>0 && onInspect && <span className="fan-lens" aria-hidden="true"/>}
    </div>}
    <div className="opponent-up">
      {Array.from({ length: Math.max(up.length, downCount) }, (_, i) => {
        const card = up[i];
        const artIndex = card?.kind === "number" ? (card.rank ?? 1) - 1 :
          card ? 10 + ACTIONS.indexOf(card.action || "") : -1;
        const downFive=ruleSet==="under-five"&&card?.kind==="number"&&card.rank===5;
        return <div className="mini-pair" key={i}>
          {i < downCount && <span className="mini-back" />}
          {card && <span className={`mini-face theme-${theme}`} data-card-id={card.id} role="img"
            title={cardLabel(card,ruleSet)} aria-label={cardLabel(card,ruleSet)}
            style={downFive?{backgroundImage:"url(/experimental/pileheads-under-five.webp)",backgroundSize:"100% 100%",backgroundPosition:"center",backgroundRepeat:"no-repeat"}:{ backgroundPosition: `${(artIndex % 4) * 100 / 3}% ${Math.floor(artIndex / 4) * 100 / 3}%` }} />}
        </div>;
      })}
    </div>
    {!targetable && setupState!=="empty" && up.length > 0 && onInspect &&
      <button className="opponent-inspect-hit" type="button" aria-haspopup="dialog"
        aria-label={`${name} face-up cards`} title="Inspect visible cards"
        onClick={onInspect} />}
  </div>;
}


export default function OpponentsStrip({g, me, theme: deckTheme, room, nameForSeat, choosingDumpTarget, chooseDumpSeat, onInspect, newestReactions, reactionSymbols, talk}: {
  g: RoomGame; me: number; theme: DeckTheme; room: Room | null;
  nameForSeat: (seat: number) => string; choosingDumpTarget: boolean;
  chooseDumpSeat: (seat: number) => void; onInspect: (seat: number) => void;
  talk?: {seat:number;text:string}|null; newestReactions: Reaction[]; reactionSymbols: Record<Reaction["kind"], string>;
}) {
  return <div className="opponents-row" data-seat-count={g.players.filter(p=>p.seat!==me).length}>
          {g.players.filter(p => p.seat !== me).map(p =>
            <PlayerPosition key={p.seat} seat={p.seat} theme={deckTheme} name={nameForSeat(p.seat)} self={false} out={p.out}
              targetable={choosingDumpTarget && !p.out} onTarget={() => chooseDumpSeat(p.seat)}
              onInspect={() => onInspect(p.seat)} character={g.smart?.seats[p.seat]?.ai} talk={talk?.seat===p.seat?talk.text:undefined}
              covered={g.smart?.seats[p.seat]?.ai===undefined&&!!(g.smart?.seats[p.seat] as {covered?:boolean}|undefined)?.covered}
              active={g.phase === "play" && g.turn === p.seat}
              lastCard={g.phase==="play"&&holdsLastCard(g,p)}
              handCount={p.handCount} up={p.up} downCount={p.downCount} botIndex={g.botSeats.indexOf(p.seat)}
              setupState={g.phase==="setup"&&room?g.botSeats.includes(p.seat)?"bot":!room.members.some(m=>m.seat===p.seat)?"empty":g.setupReady[p.seat]?"ready":"arranging":undefined}
              presence={room?.members.find(m => m.seat === p.seat)?.presence}
              reaction={newestReactions.filter(r => r.seat === p.seat).slice(-1)
                .map(r => reactionSymbols[r.kind]).join("")} />)}
        </div>;
}
