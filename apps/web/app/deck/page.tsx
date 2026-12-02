import Link from "../../components/scene-link";
import DeckWaitlist from "../../components/deck-waitlist";
import {routeMetadata} from "../../lib/seo";
import {PublicShell,PublicCard,PlayButton,actions} from "../../components/public-guide";
// Editorial personalities are separate from the canonical rules and art.
const personalities:Record<string,string>={
 "RESET":"The fresh starter. A clean slate is always a good idea.",
 "GHOST":"The quiet wildcard. Here, gone, and never quite out of the picture.",
 "SKIP":"The impatient one. Waiting is somebody else's problem.",
 "BURN":"The dramatic one. Never does anything halfway.",
 "DUMP":"The troublemaker. Always happy to share the chaos."
};
export const metadata = routeMetadata("/deck");
export default function Deck(){return <PublicShell current="/deck"><section className="public-hero"><p>58 CARDS · 15 UNIQUE FACES</p><h1>The PILEHEADS<br/>deck.</h1><p>Every card has a role. Meet the official illustrated deck. Ten numbers including 5 DOWN, five game-changing actions and one unmistakable card back.</p><PlayButton/></section><h2>Number cards</h2><p>Four copies of each rank. Match or beat the current restriction.</p><div className="public-deck">{Array.from({length:10},(_,i)=><article key={i}><PublicCard index={i} eager={i<2} label={"Number "+(i+1)+" card"}/><h3>{i+1}</h3><p>{i===4?"5 DOWN · Next number 1–5":"Number card"} · 4 copies</p>{i===4&&<p><strong>Downer Five.</strong> The resident pessimist. Always bringing the mood down.</p>}</article>)}</div><h2>Meet the action cards</h2><p>Big personalities. Bigger trouble.</p><div className="public-deck">{actions.map((action,i)=>action.name==="5 DOWN"?null:<article key={action.name}><PublicCard index={10+i} label={action.name+" card"}/><h3>{action.name}</h3><p>{action.description}</p><p>{personalities[action.name]}</p><p>{action.name==="DUMP"?2:4} copies</p></article>)}</div><h2>The signature back</h2><div className="public-deck"><article><PublicCard index={-1} label="Official card back"/><h3>PILEHEADS</h3><p>One universal back.</p></article></div><h2>From screen to table</h2><p>The physical deck is in playtesting. Retail launch date has not been announced. The same 58-card design is available to try online for free.</p><p><Link href="/how-to-play">Read the card game rules</Link> or explore <Link href="/strategy">strategy examples</Link> before your next game night.</p><DeckWaitlist/><Link href="/shop" className="public-cta">Explore the physical deck</Link><PlayButton/><a href="/pilehead/print.html" className="public-cta">Print playtest cards</a></PublicShell>}
