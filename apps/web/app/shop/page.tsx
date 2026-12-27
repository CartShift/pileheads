import {routeMetadata} from "../../lib/seo";
import Link from "../../components/scene-link";
import {PublicShell,PublicCard} from "../../components/public-guide";
import DeckWaitlist from "../../components/deck-waitlist";
import DeckShare from "../../components/deck-share";
import SocialProof from "../../components/social-proof";
import TestCheckout from "../../components/test-checkout";
import catalog from "../../lib/commerce-catalog.json";
import styles from "./shop.module.css";

export const metadata=routeMetadata("/shop");

export default function Shop(){
 const product=catalog[0];
 return <PublicShell current="/shop">
  <section className="public-hero"><p>THE PHYSICAL GAME</p><h1>Bring the pile<br/>to your table.</h1><p>The illustrated card game, beyond the screen. Our original deck is currently in playtesting.</p></section>
  <article className={styles.product}>
   <div className={styles.art} aria-label="Preview of the original card artwork">
    <PublicCard index={-1} label="Official card back" eager sizes="(max-width: 900px) 40vw, 270px"/>
    <PublicCard index={2} label="Number three card" eager sizes="(max-width: 900px) 40vw, 270px"/>
    <PublicCard index={14} label="Burn action card" eager sizes="(max-width: 900px) 40vw, 270px"/>
   </div>
   <div>
    <p className={styles.status}>IN DEVELOPMENT · NOT YET FOR SALE</p>
    <h2>{product.name}</h2>
    <p>{product.description}</p>
    <dl className={styles.facts} aria-label="Physical deck facts">
     <div><dt>Players</dt><dd>2–5</dd></div>
     <div><dt>Ages</dt><dd>8+</dd></div>
     <div><dt>Playing time</dt><dd>10–20 minutes</dd></div>
     <div><dt>Cards</dt><dd>{product.cardCount} total ({product.playingCardCount} playing + {product.ruleCardCount} rules)</dd></div>
     <div><dt>Rules</dt><dd>English / German · two double-sided cards</dd></div>
     <div><dt>Status</dt><dd>Playtesting</dd></div>
    </dl>
    <p>The physical edition is still being playtested. Pricing, shipping and the release date have not been announced and will be published here before orders open. No payment or reservation is required, and any future update list is not a preorder.</p>
    <TestCheckout/>
    <DeckWaitlist source="shop"/>
    <DeckShare/>
    <p className={styles.links}>
     <Link href="/deck" className="public-cta">Explore the cards</Link>
     <Link href="/play" className="public-cta">Play online</Link>
    </p>
   </div>
  </article>
  <SocialProof/>
 </PublicShell>;
}
