import Link from "../../components/scene-link";
import SeoJsonLd from "../../components/seo-json-ld";
import {routeMetadata,storySchema} from "../../lib/seo";
import {PublicShell,PublicCard,PlayButton} from "../../components/public-guide";

export const metadata=routeMetadata("/our-story");

// The honest version: PILEHEADS is one person's edition of a beloved
// traditional game, still in playtesting. No invented-mechanics claims,
// no retail launch date we have not announced.
export default function OurStory(){
 return <PublicShell current="/our-story">
  <SeoJsonLd data={storySchema}/>
  <section className="public-hero">
   <p>OUR STORY</p>
   <h1>One pile.<br/>One loser.<br/>One long love affair.</h1>
   <p>PILEHEADS is being made by Yotam, who fell for Shithead, the traditional shedding card game also known as Palace, and never quite got over it. This is the story of turning that table game into an illustrated deck of its own, and a free online table where friends and rivals can meet.</p>
   <PlayButton/>
  </section>

  <h2>It started with a game we did not invent</h2>
  <p>Shithead has been passed around tables for generations, under house rules that change from kitchen to kitchen. We did not invent its core mechanics, and we are not claiming to: shedding your hand, then your face-up cards, then your blind cards, picking up the pile when you are blocked, and leaving one last player holding cards all come from that tradition. Many individual twists in PILEHEADS also appear in traditional or house-rule variants.</p>
  <p>What is ours is the particular combination: a dedicated 58-card deck with its own illustrated characters, a carefully defined ruleset instead of house-rule arguments, and a digital tabletop built for the way the game actually feels: fast, spiteful and funny.</p>
  <p>Want the side-by-side version? Read <Link href="/guides/shithead-vs-pileheads">Shithead vs. PILEHEADS</Link> for exactly what changes, or the <Link href="/guides/shithead-card-game-rules">classic Shithead rules</Link> for the traditional game itself.</p>

  <h2>A deck with characters, not suits</h2>
  <div className="public-steps">
   <article><PublicCard index={9} label="PILEHEADS number 10 card"/><h3>58 cards, 15 faces</h3><p>Four copies of each number from 1 to 10, plus 18 action cards: RESET, GHOST, SKIP and BURN four times each, and DUMP twice. A single 10 is an ordinary number here, not a burn card.</p></article>
   <article><PublicCard index={4} label="5 DOWN number card"/><h3>5 DOWN changes the ceiling</h3><p>Play a numerically legal 5 and the next number must be 1–5. It is the small rule that turns a comfortable high pile into a problem for everyone.</p></article>
   <article><PublicCard index={15} label="DUMP action card"/><h3>Moves with names</h3><p>RESET, GHOST, SKIP, BURN and DUMP, plus the tactical SNAP and SLAM interrupts. Named moves make the spite legible: everyone at the table knows what just happened to them.</p></article>
  </div>
  <p>Meet every face on <Link href="/deck">the deck page</Link>, or learn the full game in <Link href="/how-to-play">how to play</Link>.</p>

  <h2>Physical deck and online table, together</h2>
  <p>PILEHEADS is being built as both: a physical illustrated deck for real tables, and a free browser game for the nights when your rivals are in another city. Online you can play 2–5 players against bots, or open a private room and share an invitation link with friends. No download and no account are needed to start.</p>
  <p>The same 58-card design drives both. If a rule changes in playtesting, it changes everywhere.</p>

  <h2>Where it honestly stands</h2>
  <p>PILEHEADS is in playtesting. The online game is playable now and free, and the physical deck is being tested as printed prototypes. The physical edition is not for sale yet, and we have not announced a retail launch date or price. When that changes, it will be announced plainly, here and on the <Link href="/shop">physical deck status page</Link>.</p>
  <p>You can join the playtest today: print the prototype deck at home with the <a href="/pilehead/print.html">printable playtest cards</a>, use the <a href="/pilehead/playtest.html">public playtest kit</a> for the current rules and scorecard, or simply play online and tell us what broke.</p>

  <h2>Come and be the Pilehead</h2>
  <p>Every round ends with one player still holding cards. Around here, that is not a failure state. That is the title.</p>
  <PlayButton/>
  <Link href="/guides/shithead-vs-pileheads" className="public-cta">Compare with Shithead</Link>
 </PublicShell>;
}
