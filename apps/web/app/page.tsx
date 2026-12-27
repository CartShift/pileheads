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
import styles from "./official-home.module.css";
import polish from "./homepage-refinement.module.css";
import scene from "./pile-city-home.module.css";

export const metadata = routeMetadata("/");

const faces = ["1","2","3","4","5","6","7","8","9","10","RESET","GHOST","UNDER","SKIP","BURN","DUMP"];
function Card({name, className = "", sizes}: {name: string; className?: string; sizes?:string}) {
  const index = faces.indexOf(name);
  return <HomeCardFace index={index} label={name.length > 2 ? name + " action card" : "Number " + name + " card"} className={styles.card + " " + className} sizes={sizes}/>;
}
function Brand() {
  return <span className={styles.brand}><img src="/stack-media/stack-home-logo-web.webp" srcSet="/stack-media/home-logo-160.webp 160w, /stack-media/home-logo-320.webp 320w, /stack-media/home-logo-480.webp 480w, /stack-media/home-logo-640.webp 640w" sizes="80px" alt="PILEHEADS" width={640} height={356} loading="lazy" decoding="async"/></span>;
}
function Button({href, children, kind = "red", resumeWhenSaved=false}: {href: string; children: React.ReactNode; kind?: "red"|"cream"|"yellow";resumeWhenSaved?:boolean}) {
  const cls = styles.button + " " + styles[kind] + " " + scene.comicButton + " " + scene[kind==="yellow"?"goldFrame":`${kind}Frame`];
  return href.startsWith("/play") ? <CampaignPlayLink className={cls} href={href} resumeWhenSaved={resumeWhenSaved}>{children}</CampaignPlayLink> : href.startsWith("/") && !href.includes("#") ? <Link className={cls} href={href}>{children}</Link> : <a className={cls} href={href}>{children}</a>;
}
const benefits = [
  {title:"Easy to learn",copy:"Match or beat the pile. Empty your hand.",number:"01"},
  {title:"Better together",copy:"Send the pile to a friend with DUMP.",number:"02"},
  {title:"One more round",copy:"One last card can change everything.",number:"03"},
] as const;
const actions = ["BURN", "DUMP", "GHOST", "RESET"];
export default function HomePage() {
  return <main className={styles.home + " " + polish.refined + " " + scene.home + " game-world game-world-title"} data-testid="official-home"><SeoJsonLd data={websiteSchema}/><SeoJsonLd data={gameSchema}/>
    <a href="#main-content" className={styles.skip}>Skip to content</a>
    <GameRoomHeader current="/"/>
    <section className={scene.hero} id="main-content" aria-labelledby="home-heading" tabIndex={-1}>
      <div className={scene.stage} data-testid="pile-city-stage">
        <div className={scene.scenery} aria-hidden="true" data-scene-layer="environment">
          <picture><source media="(max-width: 600px)" srcSet="/stack-media/pile-city/environment-mobile-420.webp 420w, /stack-media/pile-city/environment-mobile-600.webp 600w, /stack-media/pile-city/environment-mobile.webp 840w" sizes="100vw"/><img src="/stack-media/pile-city/environment.webp" srcSet="/stack-media/pile-city/environment-1120.webp 1120w, /stack-media/pile-city/environment.webp 1600w" sizes="100vw" width={1600} height={900} alt="" fetchPriority="high" draggable={false}/></picture>
        </div>
        <div className={scene.spotlight} aria-hidden="true" data-scene-layer="lighting"/>
        <div className={scene.signage} aria-hidden="true"><span className={scene.records}>RECORDS</span><span className={scene.townHall}>PILE CITY<br/>TOWN HALL</span></div>
        <div className={scene.foreground} aria-hidden="true" data-scene-layer="characters">
          {([["zen",349,359],["ghost",296,192],["skater",350,418],["burn",336,256]] as const).map(([name,width,height])=><img key={name} className={scene.mascot+" "+scene[name]} src={"/stack-media/pile-city/mascot-"+name+".webp"} width={width} height={height} alt="" data-scene-character={name} decoding="async" fetchPriority="low" draggable={false}/>)}
          <div className={scene.cards} data-scene-layer="cards"><span/><span/><span/><span/><span/></div>
        </div>
        <div className={scene.effects} aria-hidden="true" data-scene-layer="effects"><span className={scene.spark}/><span className={scene.spark}/><span className={scene.spark}/></div>
        <div className={scene.copy}>

          <img data-scene-logo className={scene.logo} src="/stack-media/home-logo-640.webp" srcSet="/stack-media/home-logo-320.webp 320w, /stack-media/home-logo-480.webp 480w, /stack-media/home-logo-640.webp 640w" sizes="(max-width: 600px) 84vw, 560px" width={640} height={356} alt="PILEHEADS" fetchPriority="high"/>
          <h1 id="home-heading">GOOD CARDS.<br/>BAD DECISIONS.</h1>
          <p className={scene.description}>The chaotic card game for friends and rivals.</p>
          <p className={scene.heroFacts} data-testid="hero-facts">2–5 players · Free online · Solo and Friends need no account</p>
          <div className={scene.actions}><Button href="/play#play-bot" resumeWhenSaved>Play now</Button><Button href="/how-to-play" kind="cream">How to play</Button></div>

        </div>
        <label className={scene.motionControl} title="Pause or resume scene motion">
          <input type="checkbox" aria-label="Pause scene motion"/>
          <svg className={scene.pauseIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></svg>
          <svg className={scene.resumeIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8L7 20z" fill="currentColor"/></svg>
        </label>
      </div>
      <div className={scene.ribbon} aria-labelledby="crew-heading">
        <h2 id="crew-heading">Meet the<br/> troublemakers</h2>
        <div className={scene.ribbonCards} role="group" aria-label="Original PILEHEADS numbered cards">{["2","3","7"].map(name=><Card key={name} name={name}/>)}</div>
        <Button href="/deck" kind="cream">Explore the crew →</Button>
      </div>
    </section>
    <section className={styles.benefits + " " + polish.paperEdge + " " + scene.benefitChapter} aria-labelledby="why-stack">
      <p className={scene.originalTagline}>ONE PILE. ONE LOSER.</p><h2 id="why-stack">Why PILEHEADS?</h2><div className={scene.comicStrip} data-testid="illustrated-benefits">
        {benefits.map(b=><article key={b.number} className={scene.comicPanel}>
          <div className={scene.panelArt} aria-hidden="true"><span>{b.number}</span><svg className={scene.benefitSymbol} viewBox="0 0 96 96" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">{b.number==="01"?<><rect x="22" y="12" width="46" height="66" rx="8" transform="rotate(-12 45 45)"/><path d="m38 46 10 10 20-25"/></>:b.number==="02"?<><rect x="12" y="28" width="32" height="46" rx="5" transform="rotate(-12 28 51)"/><rect x="52" y="22" width="32" height="46" rx="5" transform="rotate(12 68 45)"/><path d="M37 17h22m-7-7 7 7-7 7"/></>:<><path d="M72 34A28 28 0 1 0 76 58M72 17v18H54"/><path d="m50 33-11 19h13l-6 15"/></>}</svg></div>
          <div className={scene.panelCopy}><h3>{b.title}</h3><p>{b.copy}</p></div>
        </article>)}
      </div>
    </section>
    <section className={polish.moveStrip + " " + scene.moveChapter} aria-labelledby="moves-heading">
      <div className={polish.moveInner}><header className={scene.chapterHeading}><p className={styles.kicker}>Small cards. Big consequences.</p><h2 id="moves-heading">Turn the tables<span>.</span></h2></header>
      <MoveExamples/>
<Button href="/play">Try it yourself →</Button></div>
    </section>
    <section className={styles.deck + " " + scene.deckChapter} id="the-deck"><div className={styles.split}>
      <div><p className={styles.kicker}>58 playing cards. 5 special actions. 5 DOWN.</p><h2>Meet<br/>the cards<span>.</span></h2><p>Numbers keep the game moving. Action cards shake things up.</p><Button href="/deck" kind="cream">Explore the full deck →</Button></div>
      <div className={styles.actionFan + " " + polish.actionFan + " " + scene.posterFan}>{actions.map((name,i)=><Card key={name} name={name} className={styles["fan"+i]} sizes="(max-width: 600px) 100px, 170px"/>)}</div>
    </div></section>
    <section className={styles.online + " " + scene.onlineChapter} id="how-to-play"><div className={styles.split + " " + polish.onlineLayout}>
      <div className={styles.gamePreview + " " + polish.gameShowcase}><figure className={styles.phone + " " + polish.gameDevice}><picture><img src="/stack-media/pileheads-gameplay-mobile.webp" alt="Actual PILEHEADS gameplay showing the cards, player hand and tabletop" width={390} height={844} loading="lazy" decoding="async"/></picture></figure></div>
      <div className={polish.onlineCopy}><p className={styles.kicker}>No download needed</p><h2>Play online.<br/>Anytime, anywhere<span>.</span></h2><p>Empty your hand, then your face-up and face-down cards. Start against a bot or invite your own crew.</p><div className={styles.buttons}><Button href="/play">Play now →</Button><Link className={styles.textLink} href="/how-to-play">Learn the rules</Link></div><nav className={scene.playPaths} aria-label="Choose your way to play"><CampaignPlayLink href="/play#private-table">With friends <span aria-hidden="true">↗</span></CampaignPlayLink><Link href="/play#online-table">Quick Play (sign-in may be required) <span aria-hidden="true">↗</span></Link><CampaignPlayLink href="/play#practice-drills">Training Academy <span aria-hidden="true">↗</span></CampaignPlayLink></nav></div>
    </div></section>
    <section className={styles.physical + " " + scene.physicalChapter} id="physical"><div className={styles.split + " " + polish.physicalLayout}>
      <div className={polish.physicalArtwork} data-testid="physical-artwork"><div className={styles.productArt + " " + scene.productStage} aria-label="PILEHEADS card deck illustration" role="group"><div className={styles.productBox + " " + polish.box}><img src="/stack-media/home-under-five-360.webp" srcSet="/stack-media/home-under-five-180.webp 180w, /stack-media/home-under-five-360.webp 360w, /experimental/pileheads-under-five.webp 450w" sizes="(max-width: 600px) 100px, 220px" alt="PILEHEADS 5 DOWN card from the official 58-card deck" width={450} height={629} loading="lazy"/></div><div className={styles.productBack}/></div>
      <div className={polish.physicalFan} role="group" aria-label="Three illustrated numbered cards">{["4","6","8"].map((name,i)=><Card key={name} name={name} className={polish["physicalCard"+i]}/>)}</div></div>
      <div className={scene.physicalCopy} data-testid="physical-copy"><p className={styles.kicker}>From screen to table</p><h2>The physical<br/>game<span>.</span></h2><p>Big fun for game nights, holidays and spontaneous showdowns.</p><ul aria-label="Physical game facts"><li>2–5 players</li><li>Ages 8+</li><li>10–20 minutes</li><li>60 cards (58 + 2 rules)</li></ul><Button href="/shop" kind="yellow">Meet the physical deck →</Button><p className={styles.releaseNote}>In playtesting. Physical retail launch to be announced.</p></div>
      <div className={polish.physicalExtras} data-testid="physical-extras"><DeckWaitlist source="home"/><DeckShare compact url="https://pileheads.com/shop"/></div>
    </div></section>
    <section className={styles.closing} aria-labelledby="what-is-pileheads"><div className={styles.closingCopy}><p className={styles.kicker}>The game in one paragraph</p><h2 id="what-is-pileheads">What is PILEHEADS?</h2><p>PILEHEADS is a free online card game for 2 to 5 players. Match or beat the pile, use action cards like DUMP to send the pile to a rival, and empty your hand, face-up and face-down cards before everyone else. The last player holding cards loses. Play against bots or invite friends to a private room, no download and no account needed. The illustrated physical edition, with 58 playing cards and 2 rule cards, is in playtesting and not yet for sale.</p><p><Link href="/how-to-play">Read the rules</Link> · <Link href="/play-with-friends">Play with friends</Link> · <Link href="/deck">See the deck</Link></p></div></section>
    <SocialProof home/><section className={styles.closing + " " + scene.closingChapter}><div className={styles.closingCrew}><UniverseIllustration name="hero-game-night"/></div><div className={styles.closingCopy}><p className={styles.kicker}>Good games. Great company.</p><h2>Bring PILEHEADS<br/>to your table<span>.</span></h2><Button href="/play" kind="yellow">One more round? →</Button></div></section>
    <footer className={styles.footer}><Link href="/" aria-label="PILEHEADS home"><Brand/></Link><nav aria-label="Footer navigation"><CampaignPlayLink href="/play">Play online</CampaignPlayLink><Link href="/play#online-table">Quick Play</Link><Link href="/how-to-play">How to play</Link><Link href="/deck">The deck</Link><Link href="/strategy">Game strategy</Link><Link href="/shop">The physical game</Link><Link href="/profile">Profile</Link><Link href="/privacy">Privacy</Link><AnalyticsPreferences/><Link href="/terms">Terms</Link><Link href="/impressum">Impressum</Link><Link href="/play-with-friends">Playing with friends</Link><Link href="/our-story">Our story</Link><Link href="/guides/shithead-vs-pileheads">Shithead vs. PILEHEADS</Link><Link href="/press">Press kit</Link></nav><small>© PILEHEADS</small><FunnelConsent/></footer>
  </main>;
}
