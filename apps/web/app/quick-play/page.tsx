import {routeMetadata} from "../../lib/seo";
import SiteHeader from "../../components/site-header";
import QuickPlayPreview from "../../components/quick-play-preview";
export const metadata = routeMetadata("/quick-play");
export default function QuickPlayPage(){return <main className="game-shell stack-lobby ge5-lobby" data-ge5-scene="matchmaking">
 <SiteHeader current="/quick-play" skipTo="quick-play-options"/>
 <section className="entry launch-entry"><div className="entry-intro"><div className="eyebrow">QUICK PLAY</div><h1>New rivals.<br/><em>Same chaos.</em></h1><p>Meet real opponents in three-round matches. Check availability below, or play against bots and invite friends to private tables.</p><img className="quick-play-art" src="/stack-media/pile-city/mascot-hero.webp" alt="" width={327} height={365} decoding="async"/></div><div className="entry-options" id="quick-play-options" tabIndex={-1}><QuickPlayPreview/></div></section>
 </main>}
