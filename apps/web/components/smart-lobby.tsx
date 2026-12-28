"use client";
import {useEffect,useState} from "react";
import {LEVELS,ROSTER,type AiCharacter} from "../../../packages/game-protocol/ai-roster.cjs";
import {myTableName} from "../lib/quick-seat";

export const mascot=(id:string)=>`/stack-media/pile-city/mascot-${id}.webp`;
const cast=(id:string)=>ROSTER.find(c=>c.id===id)!;
const LEFT=["dj","skater"].map(cast),RIGHT=["ghost","chef","zen","hero","burn"].map(cast);

function Crew({member}:{member:AiCharacter}){
  return <span className="smart-chair" style={{["--seat" as string]:member.color}}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <span className="smart-chair-art"><img key={member.id} src={mascot(member.id)} alt="" width={200} height={200}/></span>
    <strong>{member.name}</strong><small>AI · {LEVELS[member.level]}</small></span>;
}
export default function SmartLobby({people,busy,error,onPlay,onCancel,onLocal}:{people:number;busy:boolean;error:string;onPlay:()=>void;onCancel:()=>void;onLocal:()=>void}){
  const [name,setName]=useState(""),[turn,setTurn]=useState(0);
  useEffect(()=>setName(myTableName()),[]);
  // The crew takes turns at the front; nothing moves for people who prefer that.
  useEffect(()=>{
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const timer=setInterval(()=>{if(!document.hidden)setTurn(n=>n+1)},4200);
    return()=>clearInterval(timer);
  },[]);
  return <section className="mode-card quick-play-panel smart-lobby" aria-label="Quick Play" data-busy={busy||undefined}>
    <div className="smart-table-scene" aria-hidden="true">
      <Crew member={LEFT[(turn>>1)%LEFT.length]}/>
      <span className="smart-chair smart-chair-you"><span className="smart-chair-art"><b>YOU</b></span><strong>{name||"Your seat"}</strong><small>Your seat</small></span>
      <Crew member={RIGHT[((turn+1)>>1)%RIGHT.length]}/>
    </div>
    <div className="quick-play-actions">
      <h2>Sit down. Deal. Go.</h2>
      <p className="quick-play-format">Your seat is ready. Real players are seated first, and our AI crew fills every empty chair, so there is never a queue.</p>
      <p className="smart-people" role="status" data-people={people>0||undefined}>{people>0?<><b>{people}</b> {people===1?"person is":"people are"} at the tables right now.</>:"No one else is here yet. Start with the crew, and real players can join you as they arrive."}</p>
      {error&&<div className="smart-error" role="alert"><p>{error}</p><button type="button" className="learn-button" onClick={onLocal}>Play bots on this device instead</button></div>}
      <button type="button" className="cta smart-play" disabled={busy} onClick={onPlay}>{busy?"Finding your seat…":"Take a seat"}</button>
      {busy?<button type="button" className="learn-button" onClick={onCancel}>Cancel</button>:
        <p className="smart-name">You play as <strong>{name||"…"}</strong><button type="button" onClick={()=>setName(myTableName(true))}>Change name</button></p>}
      <ul className="smart-facts" aria-label="Match format"><li>3 players</li><li>3 rounds</li><li>No sign-in</li></ul>
    </div>
    <details className="smart-crew"><summary>Meet the AI crew</summary>
      <p>They follow the same rules as you and never see hidden cards. They always carry an AI label.</p>
      <ul>{ROSTER.map(c=><li key={c.id} style={{["--seat" as string]:c.color}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mascot(c.id)} alt="" width={64} height={64} loading="lazy"/><div><strong>{c.name}</strong><em>{c.title} · {LEVELS[c.level]}</em><span>{c.style}</span></div></li>)}</ul>
    </details>
  </section>;
}
