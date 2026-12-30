import SeoJsonLd from "../components/seo-json-ld";
import {websiteSchema, gameSchema} from "../lib/seo";
import {routeMetadata} from "../lib/seo";
import Link from "../components/scene-link";
import {GameRoomHeader} from "../components/site-header";
import CampaignPlayLink from "../components/campaign-play-link";
import DeckWaitlist from "../components/deck-waitlist";
import DeckShare from "../components/deck-share";
import SocialProof from "../components/social-proof";
import MoveExamples from "../components/move-examples";
import HomeCardFace from "../components/home-card-face";
import UniverseIllustration from "../components/universe-illustration";
import {FunnelConsent} from "../components/funnel-provider";
import {AnalyticsPreferences} from "../components/google-analytics";
import CardShowcase from "../components/card-showcase";
import HeroParallax from "../components/hero-parallax";
import styles from "./home.module.css";

export const metadata = routeMetadata("/");

// Face numbers follow the official 4 x 4 artwork: 1-10 are 0-9, actions from 10.
function Card({face, className = "", label, sizes}: {face: number; className?: string; label?: string; sizes?: string}) {
  return <HomeCardFace index={face} label={label} className={styles.card + " " + className} sizes={sizes}/>;
}
function Button({href, children, kind = "red", resumeWhenSaved=false}: {href: string; children: React.ReactNode; kind?: "red"|"cream"|"gold";resumeWhenSaved?:boolean}) {
  const cls = styles.comicButton + " " + styles[kind];
  return href.startsWith("/play") ? <CampaignPlayLink className={cls} href={href} resumeWhenSaved={resumeWhenSaved}>{children}</CampaignPlayLink> : <Link className={cls} href={href}>{children}</Link>;
}
const benefits = [
  {title:"Easy to learn",copy:"Match or beat the pile. Empty your hand.",faces:[5,7]},
  {title:"Better together",copy:"Send the pile to a friend with DUMP.",faces:[15]},
  {title:"One more round",copy:"One last card can change everything.",faces:[8]},
] as const;
export default function HomePage() {
  return <main className={styles.home + " game-world game-world-title"} data-testid="official-home"><SeoJsonLd data={websiteSchema}/><SeoJsonLd data={gameSchema}/>
    <a href="#main-content" className={styles.skip}>Skip to content</a>
    <GameRoomHeader current="/"/>
    <section className={styles.hero} id="main-content" aria-labelledby="home-heading" tabIndex={-1}>
      <HeroParallax className={styles.stage}>
        <div className={styles.scenery} aria-hidden="true" data-scene-layer="environment">
          <picture><source media="(max-width: 600px)" srcSet="/stack-media/pile-city/environment-mobile-420.webp 420w, /stack-media/pile-city/environment-mobile-600.webp 600w, /stack-media/pile-city/environment-mobile.webp 840w" sizes="100vw"/><img src="/stack-media/pile-city/environment.webp" srcSet="/stack-media/pile-city/environment-1120.webp 1120w, /stack-media/pile-city/environment.webp 1600w" sizes="100vw" width={1600} height={900} alt="" fetchPriority="high" draggable={false}/></picture>
        </div>
        <div className={styles.spotlight} aria-hidden="true" data-scene-layer="lighting"/>
        <div className={styles.signage} aria-hidden="true"><span className={styles.records}>RECORDS</span><span className={styles.townHall}>PILE CITY<br/>TOWN HALL</span></div>
        <div className={styles.foreground} aria-hidden="true" data-scene-layer="characters">
          <div className={styles.dealt} data-scene-layer="cards"><span/><span/><span/><span/><span/></div>
          {([["zen",349,359],["ghost",296,192],["skater",350,418],["burn",336,256]] as const).map(([name,width,height])=><span key={name} className={styles.actor+" "+styles[name]}><img className={styles.mascot} src={"/stack-media/pile-city/mascot-"+name+".webp"} width={width} height={height} alt="" data-scene-character={name} decoding="async" fetchPriority="low" draggable={false}/></span>)}
        </div>
        <div className={styles.effects} aria-hidden="true" data-scene-layer="effects"><span/><span/><span/></div>
        <div className={styles.copy}>
          <img data-scene-logo className={styles.logo} src="/stack-media/home-logo-640.webp" srcSet="/stack-media/home-logo-320.webp 320w, /stack-media/home-logo-480.webp 480w, /stack-media/home-logo-640.webp 640w" sizes="(max-width: 600px) 84vw, 560px" width={640} height={356} alt="PILEHEADS" fetchPriority="high"/>
          <h1 id="home-heading">GOOD CARDS.<br/>BAD DECISIONS.</h1>
          <p className={styles.description}>The chaotic card game for friends and rivals.</p>
          <p className={styles.heroFacts} data-testid="hero-facts">2–5 players. Free online. Solo and Friends need no account.</p>
          <div className={styles.actions}><Button href="/play#play-bot" resumeWhenSaved>Play now</Button><Button href="/how-to-play" kind="cream">How to play</Button></div>
        </div>
        <label className={styles.motionControl} title="Pause or resume scene motion">
          <input type="checkbox" aria-label="Pause scene motion" data-motion-pause/>
          <svg className={styles.pauseIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></svg>
          <svg className={styles.resumeIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8L7 20z" fill="currentColor"/></svg>
        </label>
      </HeroParallax>
    </section>
    <section className={styles.crew} id="the-deck" aria-labelledby="crew-heading">
      <CardShowcase className={styles.crewShowcase} heading={<h2 id="crew-heading">Meet the troublemakers</h2>}><p>58 playing cards. 5 special actions. 5 DOWN.</p><Button href="/deck" kind="cream">See the full deck</Button></CardShowcase>
    </section>
    <section className={styles.moves} aria-labelledby="moves-heading">
      <div className={styles.inner}>
        <header className={styles.movesHeading}><h2 id="moves-heading">Turn the tables</h2><p>Five moves that wreck a good plan. Pick one, play it, see who pays.</p></header>
        <MoveExamples/>
        <p className={styles.movesAction}><Button href="/play">Try it for real</Button></p>
      </div>
    </section>
    <section className={styles.why} aria-labelledby="why-stack">
      <h2 id="why-stack">One pile. One loser. <span>Why PILEHEADS?</span></h2>
      <div className={styles.comicStrip} data-testid="illustrated-benefits">
        {benefits.map(b=><article key={b.title}>
          <div className={styles.panelArt} aria-hidden="true">{b.faces.map(face=><Card key={face} face={face} sizes="(max-width: 600px) 150px, 280px"/>)}</div>
          <div className={styles.caption}><h3>{b.title}</h3><p>{b.copy}</p></div>
        </article>)}
      </div>
      <div className={styles.definition}><h3 id="what-is-pileheads">What is PILEHEADS?</h3><div><p>PILEHEADS is a free online card game for 2 to 5 players. Match or beat the pile, use action cards like DUMP to send the pile to a rival, and empty your hand, face-up and face-down cards before everyone else. The last player holding cards loses. Play against bots or invite friends to a private room, no download and no account needed. The illustrated physical edition, with 58 playing cards and 2 rule cards, is in playtesting and not yet for sale.</p><nav aria-label="Learn more"><Link href="/how-to-play">Read the rules</Link><Link href="/play-with-friends">Play card games online with friends</Link><Link href="/deck">See the deck</Link></nav></div></div>
    </section>
    <section className={styles.online} id="how-to-play" aria-labelledby="online-heading"><div className={styles.inner}>
      <div className={styles.device}>
        <Card face={10} className={styles.flyA} sizes="200px"/><Card face={2} className={styles.flyB} sizes="200px"/><Card face={14} className={styles.flyC} sizes="200px"/>
        <figure><img src="/stack-media/pileheads-gameplay-mobile.webp" alt="Actual PILEHEADS gameplay showing the cards, player hand and tabletop" width={390} height={844} loading="lazy" decoding="async"/></figure>
      </div>
      <div className={styles.onlineCopy}><h2 id="online-heading">Play online. Anytime, anywhere.</h2><p>Empty your hand, then your face-up and face-down cards. Start against a bot or invite your own crew. No download needed.</p><Button href="/play">Play now, it’s free</Button><nav className={styles.playPaths} aria-label="Choose your way to play"><CampaignPlayLink href="/play#private-table">With friends</CampaignPlayLink><Link href="/play#online-table">Quick Play (sign-in may be required)</Link><CampaignPlayLink href="/play#practice-drills">Training Academy</CampaignPlayLink><Link href="/how-to-play">Learn the rules</Link></nav></div>
    </div></section>
    <section className={styles.physical} id="physical" aria-labelledby="physical-heading"><div className={styles.inner}>
      <div className={styles.physicalArtwork} data-testid="physical-artwork" role="group" aria-label="Cards from the physical PILEHEADS deck">
        <span className={styles.cardBack}/>
        {[[3,"Number 4 card"],[5,"Number 6 card"],[4,"5 DOWN card from the official 58-card deck"],[7,"Number 8 card"]].map(([face,label])=><Card key={face} face={face as number} label={label as string} sizes="(max-width: 600px) 130px, 220px"/>)}
      </div>
      <div className={styles.physicalCopy} data-testid="physical-copy"><h2 id="physical-heading">The physical game</h2><p>Big fun for game nights, holidays and spontaneous showdowns.</p><ul aria-label="Physical game facts"><li>2–5 players</li><li>Ages 8+</li><li>10–20 minutes</li><li>60 cards (58 + 2 rules)</li></ul><Button href="/shop" kind="gold">Meet the physical deck</Button><p className={styles.releaseNote}>In playtesting. Physical retail launch to be announced.</p></div>
      <div className={styles.physicalExtras} data-testid="physical-extras"><DeckWaitlist source="home"/><DeckShare compact url="https://pileheads.com/shop"/></div>
    </div></section>
    <SocialProof home/>
    <section className={styles.finale} data-testid="home-finale" aria-labelledby="finale-heading"><div className={styles.inner}>
      <div className={styles.finaleCopy}><h2 id="finale-heading">Bring PILEHEADS to your table</h2><p>Grab your friends, play a few rounds and help shape the physical game.</p><Button href="/play">One more round?</Button><nav className={styles.finaleLinks} aria-label="Before you play"><a href="/pilehead/print.html">Print playtest cards</a><Link href="/how-to-play">Read the rules</Link></nav></div>
      <div className={styles.finaleCrew}><UniverseIllustration name="hero-game-night"/></div>
    </div></section>
    <footer className={styles.footer}><Link href="/" aria-label="PILEHEADS home"><img src="/stack-media/stack-home-logo-web.webp" srcSet="/stack-media/home-logo-160.webp 160w, /stack-media/home-logo-320.webp 320w, /stack-media/home-logo-480.webp 480w, /stack-media/home-logo-640.webp 640w" sizes="160px" alt="PILEHEADS" width={640} height={356} loading="lazy" decoding="async"/></Link><nav aria-label="Footer navigation"><CampaignPlayLink href="/play">Play online</CampaignPlayLink><Link href="/play#online-table">Quick Play</Link><Link href="/how-to-play">How to play</Link><Link href="/deck">The deck</Link><Link href="/strategy">Game strategy</Link><Link href="/shop">The physical game</Link><Link href="/profile">Profile</Link><Link href="/privacy">Privacy</Link><AnalyticsPreferences/><Link href="/terms">Terms</Link><Link href="/impressum">Impressum</Link><Link href="/play-with-friends">Playing with friends</Link><Link href="/our-story">Our story</Link><Link href="/guides">Guides</Link><Link href="/guides/shithead-vs-pileheads">Shithead vs. PILEHEADS</Link><Link href="/press">Press kit</Link></nav><small>© PILEHEADS</small><FunnelConsent/></footer>
  </main>;
}
