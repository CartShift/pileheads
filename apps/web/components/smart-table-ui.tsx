"use client";
import {useEffect,useRef,useState} from "react";
import type {RoomGame,SmartTable} from "../../../packages/game-protocol";
import {LEVELS,aiCharacter,aiLine} from "../../../packages/game-protocol/ai-roster.cjs";

type Seat=SmartTable["seats"][number];
const seatName=(seat:Seat)=>seat.ai!==undefined?aiCharacter(seat.ai)?.name??"AI":seat.name;
export const smartSeatName=(table:SmartTable,seat:number)=>table.seats[seat]?seatName(table.seats[seat]):`Player ${seat+1}`;

/** Who sat down, who left and who AI is playing for, in one short line each. */
export function TableNews({code,table,me,round}:{code:string;table:SmartTable;me:number;round:number}){
  const [news,setNews]=useState(""),last=useRef<{code:string;match:number;seats:Seat[]}|null>(null);
  useEffect(()=>{
    const before=last.current;last.current={code,match:table.match,seats:table.seats};
    if(before?.code!==code){
      const mine=table.seats[me];
      if(mine.ai===undefined&&mine.from?.phase==="play"&&mine.from.round===round)setNews("You are in! The cards and points in this seat are now yours.");
      return;
    }
    const lines=table.seats.flatMap((seat,i)=>{
      const was=before.seats[i];
      if(i===me||!was)return [];
      if(seatName(was)!==seatName(seat))return [seat.ai!==undefined?`${seatName(was)} left. ${seatName(seat)} (AI) sits in.`:`${seatName(seat)} joined and takes over from ${seatName(was)}.`];
      if(seat.ai===undefined&&was.ai===undefined&&!!seat.covered!==!!was.covered)return [seat.covered?`${seat.name} is away. AI plays for them.`:`${seat.name} is back.`];
      return [];
    });
    if(lines.length)setNews(lines.join(" "));
  },[code,table,me,round]);
  useEffect(()=>{if(!news)return;const timer=setTimeout(()=>setNews(""),5200);return()=>clearTimeout(timer)},[news]);
  return <div className="table-news" role="status" aria-live="polite">{news&&<span key={news}>{news}</span>}</div>;
}
/** The line an AI just said. It fades by itself and is never repeated on reload. */
export function useTableTalk(code:string|undefined,table:SmartTable|undefined,muted:boolean){
  const [talk,setTalk]=useState<{seat:number;text:string}|null>(null),seen=useRef("");
  const say=table?.say,key=code&&say?code+":"+say.n:"";
  useEffect(()=>{
    const first=!seen.current.startsWith(code+":");
    if(!key||seen.current===key)return;
    seen.current=key;
    const text=aiLine(say!.line);
    if(!text||muted||(first&&!say!.line.endsWith(".hello")))return;
    setTalk({seat:say!.seat,text});
  },[key,code,say,muted]);
  useEffect(()=>{if(!talk)return;const timer=setTimeout(()=>setTalk(null),3600);return()=>clearTimeout(timer)},[talk]);
  return muted?null:talk;
}
export function CoverBanner({busy,onReturn}:{busy:boolean;onReturn:()=>void}){
  return <aside className="coach-tip smart-cover" aria-label="AI is playing for you"><div><strong>AI IS PLAYING FOR YOU</strong><span>You were away, so the table kept going. Your seat and points are still yours.</span></div><button type="button" disabled={busy} onClick={onReturn}>Take back my seat</button></aside>;
}
export function AiProfile({id}:{id:string}){
  const c=aiCharacter(id);if(!c)return null;
  return <p className="ai-profile" style={{["--seat" as string]:c.color}}><span className="avatar-large" data-character={c.id} aria-hidden="true"/><span><strong>{c.title} · {LEVELS[c.level]} AI</strong>{c.style}</span></p>;
}
/** Setup and result actions at a Quick Play table. There is no host and no invitation. */
export function SmartActions({g,me,busy,onReady,onNext,onNewTable}:{g:RoomGame;me:number;busy:boolean;onReady:(ready:boolean)=>void;onNext:(ready:boolean)=>void;onNewTable:()=>void}){
  const table=g.smart!,others=table.seats.filter((s,i)=>i!==me&&s.ai===undefined&&!s.covered).length;
  const waiting=table.seats.flatMap((s,i)=>i!==me&&s.ai===undefined&&!s.covered&&!(g.phase==="setup"?g.setupReady[i]:g.rematchReady?.[i])?[s.name]:[]);
  const names=waiting.join(" and "),done=g.phase==="over"&&g.round>=table.rounds;
  const mine=g.phase==="setup"?g.setupReady[me]:!!g.rematchReady?.[me];
  const from=table.seats[me].ai===undefined?table.seats[me].from:undefined;
  if(g.phase==="setup")return <div className="setup-controls" data-setup-state={mine?"ready":"arranging"}>
    <div className="setup-instructions"><strong>{mine?`Waiting for ${names||"the table"}`:others?"Swap cards, then get ready":"Swap cards, then deal"}</strong>
      <p>{mine?"The round starts as soon as everyone is ready.":from?.phase==="setup"&&from.round===g.round?"Your cards are already sorted. Swap any you like: a hand card first, then a face-up card.":"Select a hand card, then a face-up card to swap them."}</p></div>
    <div className="button-group"><button type="button" className={mine?"secondary-button":"primary-button"} disabled={busy} onClick={()=>onReady(!mine)}>{mine?"Change cards":others?"I'm ready":"Start round"}</button></div>
  </div>;
  return <div className="setup-controls">
    <div><strong>{done?"Match complete":"Next round"}</strong><p role="status">{mine?`Waiting for ${names||"the table"}.`:done?"Same table again, or a fresh one?":others?"The next round starts when everyone is ready.":`Round ${g.round+1} of ${table.rounds} is next.`}</p></div>
    <div className="button-group">
      <button type="button" className={mine?"secondary-button":"primary-button"} disabled={busy} onClick={()=>onNext(!mine)}>{mine?"Not yet":done?"Rematch":`Deal round ${g.round+1}`}</button>
      {done&&<button type="button" className="secondary-button" disabled={busy} onClick={onNewTable}>Find new opponents</button>}
    </div>
  </div>;
}
