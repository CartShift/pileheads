import {routeMetadata} from "../../lib/seo";
import Link from "../../components/scene-link";
import {PublicShell,PublicCard} from "../../components/public-guide";
import DeckWaitlist from "../../components/deck-waitlist";
import TestCheckout from "../../components/test-checkout";
import catalog from "../../lib/commerce-catalog.json";
import styles from "./shop.module.css";

export const metadata=routeMetadata("/shop");

export default function Shop(){
 const product=catalog[0];
 return <PublicShell current="/shop">
  <section className="public-hero"><p>THE PHYSICAL GAME</p><h1>Bring the pile<br/>to your table.</h1><p>The illustrated card game, beyond the screen. Our original deck is currently in playtesting.</p></section>
  <article className={styles.product}>
   <figure className={styles.productFigure} data-testid="physical-deck-visual" data-deck-artwork="V12.3" data-packaging-artwork="V12">
    <div className={styles.art}>
      <div className={styles.packaging}><img className={styles.boxFront} src="/stack-media/stack-home-box-web.webp?v=packaging-v12" width={440} height={607} alt="Original PILEHEADS V12 tuck-box front" fetchPriority="high"/><img className={styles.boxSpine} src="/stack-media/stack-home-box-side-v2.webp?v=packaging-v12" width={242} height={1000} alt=""/></div>
      <div className={styles.stack}><PublicCard index={-1} label="Official card back" eager/></div>
      <div className={styles.productFan}><PublicCard index={1} label="Number two card" eager/><PublicCard index={14} label="Burn action card" eager/><PublicCard index={11} label="Ghost action card" eager/></div>
    </div><figcaption>Digital mockup using the original packaging design and official deck artwork. Not a photograph of a manufactured deck.</figcaption>
   </figure>
   <div><p className={styles.status}>IN DEVELOPMENT · NOT YET FOR SALE</p><h2>{product.name}</h2><p>{product.description}</p><p>{product.cardCount} cards · Original illustrated edition</p><p>Pricing, shipping and the release date will be announced before orders open. No payment or reservation is required.</p><TestCheckout/><DeckWaitlist/><Link href="/deck" className="public-cta">Explore the cards</Link><Link href="/play" className="public-cta">Play online</Link></div>
  </article>
 </PublicShell>;
}
