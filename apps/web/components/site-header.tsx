import Link from "./scene-link";
import CampaignPlayLink from "./campaign-play-link";

export type SiteRoute = "/" | "/play" | "/quick-play" | "/how-to-play" | "/deck" | "/profile" | "/strategy" | "/our-story" | "/guides/shithead-vs-pileheads" | "/shop" | "/guides/shithead-card-game-rules" | "/play-with-friends" | "/press";

const links = [
  { href: "/how-to-play", label: "How to play" },
  { href: "/deck", label: "The deck" },
  { href: "/shop", label: "Shop" },
  { href: "/profile", label: "Profile" },
] as const;

export function BrandLink({current=false,compact=false,offline=false}: {current?:boolean;compact?:boolean;offline?:boolean}) {
  if(offline)return <span className={(compact?"logo ":"")+"stack-site-brand"}><img src="/stack-media/stack-home-logo-web.webp" alt="PILEHEADS" width={640} height={356}/></span>;
  return <Link href="/" className={(compact?"logo ":"")+"stack-site-brand"} aria-label="PILEHEADS home" aria-current={current?"page":undefined}>
    <img src="/stack-media/stack-home-logo-web.webp" srcSet="/stack-media/home-logo-160.webp 160w, /stack-media/home-logo-320.webp 320w, /stack-media/home-logo-480.webp 480w, /stack-media/home-logo-640.webp 640w" sizes={compact?"(max-width: 600px) 100px, 132px":"132px"} alt="PILEHEADS" width={640} height={356}/>
  </Link>;
}

/** Shared public/lobby navigation. Active rounds retain their compact game header. */
export default function SiteHeader({current,offline=false,titleScreen=false,skipTo}: {current?: SiteRoute;offline?:boolean;titleScreen?:boolean;skipTo?:string}) {
  return (
    <header className="pileheads-masthead" data-title-screen={titleScreen ? "" : undefined}>
      {skipTo && <a className="stack-skip-link" href={"#"+skipTo}>Skip to main content</a>}
      <nav className="stack-site-nav" aria-label="Main navigation">
        <BrandLink current={current==="/"} offline={offline}/>
        {offline?<span>Offline table</span>:<div className="stack-site-links">
          {!titleScreen&&<CampaignPlayLink href="/play" className="stack-nav-primary" current={current==="/play"}>Play online</CampaignPlayLink>}
          {(titleScreen?links.filter(link=>link.href!=="/shop"):links).map(({href,label})=><Link key={href} href={href} prefetch={false} aria-current={current===href?"page":undefined}>{label}</Link>)}
        </div>}
      </nav>
    </header>
  );
}


/** One HUD across the title screen, lobby and player-facing destinations. */
export function GameRoomHeader({current,offline=false,onSettings,skipTo}: {
  current?: SiteRoute; offline?: boolean; onSettings?: ()=>void; skipTo?: string;
}) {
  return <header className="game-room-hud">
    {skipTo && <a className="stack-skip-link" href={"#"+skipTo}>Skip to main content</a>}
    <BrandLink current={current==="/"} compact offline={offline}/>
    <div className="game-room-hud-actions">
      {onSettings && <button type="button" className="game-room-icon" aria-label="Game settings" title="Game settings" onClick={onSettings}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m9 3-.8 2.5-2 .9-2.4-1.1-2 3.4 1.8 1.9v2.5l-1.8 1.9 2 3.4 2.4-1.1 2 .9.8 2.8h4l.8-2.8 2-.9 2.4 1.1 2-3.4-1.8-1.9v-2.5l1.8-1.9-2-3.4-2.4 1.1-2-.9L13 3Z"/></svg></button>}
      {!offline && <>
        {current!=="/play" && <CampaignPlayLink href="/play" className="game-world-play"><span aria-hidden="true">▶</span> Play</CampaignPlayLink>}
        <Link className="game-room-icon" href="/profile" aria-label="Your profile" title="Your profile" aria-current={current==="/profile"?"page":undefined}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-1.5a7.5 7.5 0 0 1 15 0V20"/></svg></Link>
        <details className="game-room-menu"><summary className="game-room-icon" aria-label="Game menu" title="Game menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></summary>
          <nav aria-label="Main navigation">
            {[{href:"/play",label:"Game room"},{href:"/profile#hq-friends",label:"Friends & rivals"},{href:"/how-to-play",label:"How to play"},{href:"/deck",label:"The deck"},{href:"/our-story",label:"Our story"},{href:"/shop",label:"Physical deck"},{href:"/",label:"Home"}].map(({href,label})=><Link key={href} href={href} aria-current={current===href?"page":undefined}>{label}</Link>)}
          </nav>
        </details>
      </>}
    </div>
  </header>;
}
