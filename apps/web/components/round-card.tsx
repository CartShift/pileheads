"use client";
import {useEffect,useState} from "react";
import PlayerCard from "./player-card";
import {CardCore,cardAccount,cardName,loadCard,saveCardToAccount,signInToSaveCard,syncCard,watchCard,type Card,type CardAccount} from "../lib/player-card-client";
import styles from "./player-card.module.css";
export type RoundGain={key:string;unlocked:string[];finished:boolean};
const LATER="pileheads.card-later.v1";
const later=()=>{try{return sessionStorage.getItem(LATER)==="1"}catch{return false}};
/** The card after a finished round, with one offer to keep it. The offer never
 * blocks the rematch and stays away for the visit after "Later". */
export default function RoundCard({gain,offline=false}:{gain:RoundGain|null;offline?:boolean}){
 const [card,setCard]=useState<Card|null>(null),[account,setAccount]=useState<CardAccount|null>(null),[saved,setSaved]=useState<boolean|null>(null);
 const [hidden,setHidden]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const refresh=()=>setCard(loadCard());refresh();setHidden(later());return watchCard(refresh)},[]);
 useEffect(()=>{
  if(offline||loadCard().off)return;
  let live=true;
  void (async()=>{try{
   const next=await cardAccount();if(!live)return;setAccount(next);
   if(next.available&&next.signedIn){const kept=await syncCard();if(live)setSaved(kept)}
  }catch{/* The card stays complete on this device. */}})();
  return()=>{live=false};
 },[gain?.key,offline]);
 if(!card||card.off||CardCore.isEmpty(card))return null;
 const unlocked=gain?.unlocked??[],points=(gain?.finished?CardCore.ROUND_POINTS:0)+unlocked.length*CardCore.TROPHY_POINTS;
 const total=CardCore.points(card),level=CardCore.levelFor(total),levelUp=points>0&&level>CardCore.levelFor(Math.max(0,total-points));
 const trophy=CardCore.TROPHIES.find(t=>t.id===unlocked.at(-1));
 const ask=!hidden&&account?.available===true&&(account.signedIn?saved===false:true);
 async function keep(){
  setBusy(true);setError("");
  try{if(account?.signedIn){await saveCardToAccount();setSaved(true)}else await signInToSaveCard()}
  catch{setError("That did not work. Your card is still safe on this device.")}
  finally{setBusy(false)}
 }
 return <section className={styles.after} aria-label="Your player card">
  {points>0&&<ul className={styles.gain} aria-label="Earned this round"><li>+{points} points</li>{levelUp&&<li data-kind="level">Level {level}!</li>}{unlocked.map(id=><li key={id} data-kind="trophy">★ {CardCore.TROPHIES.find(t=>t.id===id)?.name}</li>)}</ul>}
  <PlayerCard card={card} name={cardName()||"You"} fresh={unlocked} compact/>
  {ask&&<div className={styles.ask}>
   <strong>{trophy?`You won “${trophy.name}”. Keep it?`:levelUp?`Level ${level}. Keep it?`:"Keep your card?"}</strong>
   <span className={styles.why}>{account?.signedIn?"Save this card to your account and pick it up on any device.":"Right now this card lives only in this browser. Save it and pick it up on any device."}</span>
   <div className={styles.buttons}><button type="button" className={styles.save} disabled={busy} onClick={()=>void keep()}>{busy?"One moment…":account?.signedIn?"Save to my account":"Save with Google"}</button><button type="button" className={styles.later} disabled={busy} onClick={()=>{setHidden(true);try{sessionStorage.setItem(LATER,"1")}catch{}}}>Later</button></div>
   {account?.privacyUrl&&<small>Free. We store your card, not your email. <a href={account.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy notice</a></small>}
  </div>}
  {error&&<div role="alert" className={styles.note}>{error}</div>}
  {saved===true&&<div role="status" className={styles.note}>✓ Saved to your account</div>}
 </section>;
}
