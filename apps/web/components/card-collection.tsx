"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {CardCore,clearCard,loadCard,saveCard,watchCard,type Card} from "../lib/player-card-client";
import styles from "./player-card.module.css";
/** Trophies, characters and titles in one place. */
export default function CardCollection(){
 const [card,setCard]=useState<Card|null>(null),[message,setMessage]=useState(""),[confirm,setConfirm]=useState(false);
 useEffect(()=>{const refresh=()=>setCard(loadCard());refresh();return watchCard(refresh)},[]);
 if(!card)return null;
 const view=CardCore.view(card);
 function equip(slot:"portrait"|"title",id:string){
  // Freeze the visible pair, so choosing one never changes the other.
  const ok=saveCard({...loadCard(),portrait:view.portrait.id,title:view.title.id,[slot]:id,styled:true});
  setMessage(ok?"Card updated.":"This browser could not save your choice.");
 }
 return <section className="hq-panel hq-guest" id="hq-collection" aria-label="Card collection">
  <div className="hq-label">YOUR COLLECTION</div><h3>Make it yours.</h3>
  {card.off?<><p>Your card is turned off on this device. Rounds and trophies are not collected.</p><button type="button" className="hq-secondary" onClick={()=>{saveCard({...loadCard(),off:false});setMessage("Your card is on again.")}}>Turn my card on</button></>:<>
   <h4 className={styles.sub}>Trophies</h4>
   <ul className={styles.shelf}>{CardCore.TROPHIES.map(t=>{const earned=card.trophies.includes(t.id);return <li key={t.id} data-earned={earned}><span aria-hidden="true">★</span><strong>{t.name}</strong><small>{earned?"Earned":t.description}</small></li>})}</ul>
   <h4 className={styles.sub}>Characters</h4>
   <div className={styles.portraits} data-player-portrait-picker role="group" aria-label="Choose character">{view.portraits.map(p=><button type="button" key={p.id} disabled={!p.open} aria-pressed={p.id===view.portrait.id} onClick={()=>equip("portrait",p.id)}><img src={p.asset} width={64} height={64} alt=""/>{p.name}<small>{!p.open?`Reach level ${p.level}`:p.id===view.portrait.id?"On your card":"Choose"}</small></button>)}</div>
   <h4 className={styles.sub}>Titles</h4>
   <div className={styles.titles} role="group" aria-label="Choose title">{view.titles.filter(t=>t.open).map(t=><button type="button" key={t.id} aria-pressed={t.id===view.title.id} onClick={()=>equip("title",t.id)}>{t.name}</button>)}</div>
   <p>Every trophy brings its own title. Lessons in the <Link href="/play#practice-drills">Academy</Link> unlock characters and titles too. This is your personal collection, not a ranking.</p>
   <details className="hq-disclosure"><summary>Card settings</summary>
    {confirm?<div className="hq-confirm"><p>This clears the card on this device. A copy saved to an account stays there until you delete the account.</p><div className="hq-actions"><button type="button" className="hq-danger" onClick={()=>{clearCard();setConfirm(false);setMessage("Card cleared on this device.")}}>Clear my card</button><button type="button" className="hq-danger" onClick={()=>{clearCard(true);setConfirm(false);setMessage("Card cleared and turned off.")}}>Clear and turn off</button><button type="button" className="hq-secondary" onClick={()=>setConfirm(false)}>Cancel</button></div></div>:<button type="button" className="hq-secondary" onClick={()=>setConfirm(true)}>Clear or turn off my card</button>}
   </details>
  </>}
  {message&&<p role="status" className="hq-feedback">{message}</p>}
 </section>;
}
