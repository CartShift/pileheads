import Link from "./scene-link";
import {GameRoomHeader,type SiteRoute} from "./site-header";
import CampaignPlayLink from "./campaign-play-link";
import MobileScenePreload from "./mobile-scene-preload";
// Five named action cards plus 5 DOWN, which is a number card with a
// restriction effect. Descriptions state the rule, not just the flavour.
export const actions=[
 {name:"RESET",description:"Clear the number restriction; the pile stays. Any number can follow."},
 {name:"GHOST",description:"Transparent: keep the current number or 5 DOWN restriction."},
 {name:"5 DOWN",description:"A number card, not an action: play a numerically legal 5; the next number must be 1–5."},
 {name:"SKIP",description:"Skip one active player per SKIP card played. Play two together to skip two players. Not used in two-player games."},
 {name:"BURN",description:"Burn the whole pile, including BURN, and play again."},
 {name:"DUMP",description:"Discard DUMP and send the existing pile to a chosen active opponent, then play again. If they already held DUMP, they may counter instead and take the next turn."}
] as const;
export function PublicCard({index,label,eager=false,sizes="(max-width: 600px) 40vw, 190px"}:{index:number;label:string;eager?:boolean;sizes?:string}){
 if(index===4)return <img role="img" alt={label} className="public-card" width={140} height={197} src="/experimental/pileheads-under-five.webp" srcSet="/stack-media/home-under-five-180.webp 180w, /stack-media/home-under-five-360.webp 360w, /experimental/pileheads-under-five.webp 450w" sizes={sizes} loading={eager?"eager":"lazy"} fetchPriority={eager?"high":"auto"} decoding="async"/>;
 const base="/stack-media/cards/"+(index<0?"back":"face-"+index);
 return <img role="img" alt={label} className={"public-card"+(index<0?" public-back":"")} width={140} height={197} src={base+"-140.webp?v=production-v123"} srcSet={base+"-140.webp?v=production-v123 140w, "+base+"-280.webp?v=production-v123 280w, "+base+"-400.webp?v=production-v123 400w"} sizes={sizes} loading={eager?"eager":"lazy"} fetchPriority={eager?"high":"auto"} decoding="async"/>;
}
// Footer labels say exactly where each link goes: the story is the story,
// the comparison is the comparison, and the physical deck is still in
// playtesting rather than on sale. No internal feedback route is linked
// from public navigation; the playtest kit is a public print-and-play offer.
export function PublicShell({children,current}:{children:React.ReactNode;current:SiteRoute}){return <div className="launch-public game-world game-world-public" data-public-page={current}><MobileScenePreload/><GameRoomHeader current={current} skipTo="public-main-content"/><main className="public-main" id="public-main-content" tabIndex={-1}>{children}</main><footer className="public-footer"><Link prefetch={false} href="/">PILEHEADS home</Link><Link href="/play#online-table">Quick Play</Link><Link prefetch={false} href="/how-to-play">How to play</Link><Link prefetch={false} href="/deck">The 58-card deck</Link><Link prefetch={false} href="/strategy">Strategy</Link><Link prefetch={false} href="/our-story">Our story</Link><Link prefetch={false} href="/guides">Guides</Link><Link prefetch={false} href="/guides/shithead-vs-pileheads">Shithead vs. PILEHEADS</Link><Link prefetch={false} href="/play-with-friends">Play with friends</Link><Link href="/shop">Physical deck status</Link><Link prefetch={false} href="/press">Press kit</Link><Link href="/profile">Your profile</Link><a href="/pilehead/playtest.html">Public playtest kit</a><a href="/pilehead/print.html">Print playtest cards</a></footer></div>}
export function PlayButton(){return <CampaignPlayLink href="/play" className="public-cta">Play free online</CampaignPlayLink>}
