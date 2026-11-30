import Link from "./scene-link";
import CampaignPlayLink from "./campaign-play-link";

export type SiteRoute = "/" | "/play" | "/quick-play" | "/how-to-play" | "/deck" | "/profile" | "/strategy" | "/guides/shithead-vs-pileheads" | "/shop";

const links = [
  { href: "/quick-play", label: "Quick Play" },
  { href: "/how-to-play", label: "How to play" },
  { href: "/deck", label: "The deck" },
  { href: "/shop", label: "Shop" },
  { href: "/profile", label: "Profile" },
] as const;

export function BrandLink({current=false,compact=false,offline=false}: {current?:boolean;compact?:boolean;offline?:boolean}) {
  if(offline)return <span className={(compact?"logo ":"")+"stack-site-brand"}><img src="/stack-media/stack-home-logo-web.webp" alt="PILEHEADS" width={640} height={356}/></span>;
  return <Link href="/" className={(compact?"logo ":"")+"stack-site-brand"} aria-label="PILEHEADS home" aria-current={current?"page":undefined}>
    <img src="/stack-media/stack-home-logo-web.webp" alt="PILEHEADS" width={640} height={356}/>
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
          {(titleScreen?links.filter(link=>link.href!=="/quick-play"&&link.href!=="/shop"):links).map(({href,label})=><Link key={href} href={href} prefetch={href === "/quick-play" || href === "/deck" || href === "/how-to-play" ? undefined : false} aria-current={current===href?"page":undefined}>{label}</Link>)}
        </div>}
      </nav>
    </header>
  );
}
