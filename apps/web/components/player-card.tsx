"use client";
import {CardCore,type Card} from "../lib/player-card-client";
import styles from "./player-card.module.css";

/** The player card itself: same face on the profile and after a round. */
export default function PlayerCard({card,name,fresh=[],compact=false}:{card:Card;name:string;fresh?:string[];compact?:boolean}){
 const view=CardCore.view(card);
 return <article className={styles.card} data-portrait={view.portrait.id} data-compact={compact||undefined} aria-label={`Player card: ${name}, ${view.title.name}, level ${view.level}`}>
  <div className={styles.art}><img src={view.portrait.asset} alt="" width={220} height={220}/><span className={styles.level}><small>LEVEL</small><strong>{view.level}</strong></span></div>
  <div className={styles.body}>
   <strong className={styles.name}>{name}</strong>
   <span className={styles.title}>{view.title.name}</span>
   <div className={styles.track} role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={view.span} aria-valuenow={view.into}><i style={{width:Math.max(3,view.into/view.span*100)+"%"}}/></div>
   <small className={styles.next}>{view.toNext} points to level {view.level+1}</small>
   <ul className={styles.pips} aria-label={`${card.trophies.length} of ${CardCore.TROPHIES.length} trophies`}>{CardCore.TROPHIES.map(t=><li key={t.id} data-earned={card.trophies.includes(t.id)} data-fresh={fresh.includes(t.id)||undefined} title={t.name} aria-hidden="true">★</li>)}</ul>
   {!compact&&<dl className={styles.stats}><div><dt>Rounds</dt><dd>{card.rounds.toLocaleString("en")}</dd></div><div><dt>First out</dt><dd>{card.firsts.toLocaleString("en")}</dd></div><div><dt>Trophies</dt><dd>{card.trophies.length}/{CardCore.TROPHIES.length}</dd></div></dl>}
  </div>
 </article>;
}
