import Link from "./scene-link";
import SiteHeader, {type SiteRoute} from "./site-header";
import CampaignPlayLink from "./campaign-play-link";
export const actions=[
 {name:"RESET",description:"Any number can follow."},
 {name:"GHOST",description:"Keep the current number restriction."},
 {name:"5 DOWN",description:"Play a numerically legal 5; the next number must be 1–5."},
 {name:"SKIP",description:"Skip one active player per SKIP card played. Play two together to skip two players. Not used in two-player games."},
 {name:"BURN",description:"Burn the pile and play again."},
 {name:"DUMP",description:"Give the pile to an active opponent. If they already hold DUMP, they can counter or keep it."}
] as const;
export function PublicCard({index,label,eager=false}:{index:number;label:string;eager?:boolean}){
 if(index===4)return <img role="img" alt={label} className="public-card" width={140} height={197} src="/experimental/pileheads-under-five.webp?v=production-v123" loading={eager?"eager":"lazy"} decoding="async"/>;
 const base="/stack-media/cards/"+(index<0?"back":"face-"+index);
 return <img role="img" alt={label} className={"public-card"+(index<0?" public-back":"")} width={140} height={197} src={base+"-140.webp?v=production-v123"} srcSet={base+"-140.webp?v=production-v123 140w, "+base+"-280.webp?v=production-v123 280w"} sizes="140px" loading={eager?"eager":"lazy"} fetchPriority={eager?"high":"auto"} decoding="async"/>;
}
export function PublicShell({children,current}:{children:React.ReactNode;current:SiteRoute}){return <div className="launch-public" data-public-page={current}><a className="public-skip-link" href="#public-main-content">Skip to content</a><SiteHeader current={current}/><main className="public-main" id="public-main-content" tabIndex={-1}>{children}</main><footer className="public-footer"><Link prefetch={false} href="/">PILEHEADS</Link><Link href="/quick-play">Quick Play</Link><Link prefetch={false} href="/how-to-play">Rules</Link><Link prefetch={false} href="/deck">The deck</Link><Link prefetch={false} href="/strategy">Strategy</Link><Link prefetch={false} href="/guides/shithead-vs-pileheads">Shithead comparison</Link><Link prefetch={false} href="/guides/shithead-card-game-rules">Classic card game rules</Link><Link prefetch={false} href="/play-with-friends">Play with friends</Link><Link href="/shop">Shop</Link><Link prefetch={false} href="/press">Press kit</Link><Link href="/profile">Profile</Link><a href="/pilehead/playtest.html">Playtest kit</a></footer></div>}
export function PlayButton(){return <CampaignPlayLink href="/play" className="public-cta">Play free online →</CampaignPlayLink>}
