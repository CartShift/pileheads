import Link from "../../components/scene-link";
import {routeMetadata} from "../../lib/seo";
import {PublicShell,PlayButton} from "../../components/public-guide";

export const metadata=routeMetadata("/guides");

const guides=[
 {
  href:"/how-to-play",
  title:"How to play PILEHEADS",
  copy:"The full rules for the dedicated 58-card deck: setup, five action types, 5 DOWN, SNAP, SLAM and Counter DUMP."
 },
 {
  href:"/strategy",
  title:"PILEHEADS strategy",
  copy:"When to save action cards, when to take the pile, and how to prepare your face-up cards for the endgame."
 },
 {
  href:"/play-with-friends",
  title:"Play card games online with friends",
  copy:"Create a private browser table for 2 to 5 players, share the invitation link, and fill empty seats with bots if you like."
 },
 {
  href:"/guides/shithead-card-game-rules",
  title:"Shithead (Palace) card game rules",
  copy:"A classic standard-deck ruleset for the traditional game, including setup, special cards and common house-rule choices."
 },
 {
  href:"/guides/shithead-vs-pileheads",
  title:"Shithead vs. PILEHEADS",
  copy:"What PILEHEADS keeps from the traditional game, and what changes with its own illustrated deck and named action cards."
 },
 {
  href:"/deck",
  title:"Meet the 58-card deck",
  copy:"The 15 illustrated card faces, five action types, 5 DOWN, and the physical edition now in playtesting."
 }
] as const;

export default function Guides(){
 return <PublicShell current="/guides">
  <section className="public-hero"><p>LEARN THE PILE</p><h1>PILEHEADS guides</h1><p>Rules, strategy and comparisons for PILEHEADS and the traditional Shithead or Palace card game. Start with the basics, then bring your friends to a free browser table.</p><PlayButton/></section>
  <h2>Choose a guide</h2>
  <div className="public-steps">{guides.map(guide=><article key={guide.href}><h3><Link href={guide.href}>{guide.title}</Link></h3><p>{guide.copy}</p></article>)}</div>
  <h2>New to the table?</h2>
  <p>PILEHEADS is free to play online for 2 to 5 players, ages 8 and up, and a round takes about 10 to 20 minutes. Practice against bots first, or invite friends to a private room. No download and no account needed to start.</p>
  <p><Link href="/play-with-friends">See how playing with friends works</Link> or <Link href="/how-to-play">read the PILEHEADS rules</Link>.</p>
 </PublicShell>;
}
