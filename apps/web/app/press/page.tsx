import Link from "../../components/scene-link";
import {routeMetadata} from "../../lib/seo";
import {PublicShell,PublicCard,PlayButton} from "../../components/public-guide";

export const metadata=routeMetadata("/press");
export default function PressPage(){
 return <PublicShell current="/press">
  <section className="public-hero"><p>MEDIA RESOURCES</p><h1>PILEHEADS press kit.</h1><p>One pile. One loser. An illustrated card game for friends and rivals, playable in a browser. The physical deck is in playtesting.</p><PlayButton/></section>
  <h2>Game facts</h2>
  <div className="public-steps"><article><h3>2–5 players</h3><p>Private online rooms or solo bot practice.</p></article><article><h3>60 physical cards</h3><p>58 playing cards (40 numbered, 18 action; 15 unique face designs), plus 2 bilingual double-sided rule cards.</p></article><article><h3>Shedding game</h3><p>Hand, face-up and face-down layers. The last player with cards loses.</p></article></div>
  <h2>Short description</h2><p>PILEHEADS is a tactical shedding card game inspired by traditional Shithead and Palace. Its custom illustrated deck, five named action types and 5 DOWN let players change the pile, interrupt with matching cards and send trouble back to a rival. Play in the browser with bots or friends; the physical edition is still in development.</p>
  <h2>Logo and deck assets</h2>
  <div className="public-steps"><article><img src="/stack-media/stack-home-logo-web.webp" alt="Official PILEHEADS logo" width={640} height={356} style={{width:"100%",height:"auto"}} loading="lazy"/><h3>Official logo</h3><a href="/stack-media/stack-home-logo-web.webp">Open WebP logo</a></article><article><img src="/stack-media/pileheads-social.png?v=production-v123" alt="PILEHEADS logo and illustrated cards" width={1200} height={630} style={{width:"100%",height:"auto"}} loading="lazy"/><h3>Social image</h3><a href="/stack-media/pileheads-social.png?v=production-v123">Open PNG image</a></article><article><img src="/stack-media/pileheads-gameplay-mobile.webp" alt="Actual PILEHEADS browser gameplay" width={390} height={844} style={{width:"100%",height:"auto"}} loading="lazy"/><h3>Gameplay screenshot</h3><a href="/stack-media/pileheads-gameplay-mobile.webp">Open gameplay screenshot</a></article></div>
  <h2>Illustrated deck</h2><div className="public-deck">{[{i:2,t:"Number 3"},{i:14,t:"BURN"},{i:15,t:"DUMP"},{i:-1,t:"Card back"}].map(c=><article key={c.i}><PublicCard index={c.i} label={c.t}/><h3>{c.t}</h3></article>)}</div><p><Link href="/deck">See all card faces</Link>. Artwork is protected; these previews are not a blanket license to redistribute the deck or use its art commercially. Contact the operator for media permissions.</p>
  <h2>Useful links and contact</h2><p><Link href="/">Official website</Link> · <Link href="/play">Browser game</Link> · <Link href="/how-to-play">Official rules</Link> · <Link href="/shop">Physical deck status</Link> · <Link href="/our-story">Our story</Link> · <Link href="/guides/shithead-vs-pileheads">Shithead vs. PILEHEADS</Link> · <Link href="/impressum">Operator contact</Link></p>
  <p>There is no announced retail release date, price, native app or commercial availability. Please describe the current online game and physical playtest status accurately.</p>
 </PublicShell>;
}
