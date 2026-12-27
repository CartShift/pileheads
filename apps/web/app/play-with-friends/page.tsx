import Link from "../../components/scene-link";
import CampaignPlayLink from "../../components/campaign-play-link";
import {routeMetadata, friendsFaqSchema} from "../../lib/seo";
import SeoJsonLd from "../../components/seo-json-ld";
import {PublicShell,PlayButton} from "../../components/public-guide";
import DeckShare from "../../components/deck-share";

export const metadata=routeMetadata("/play-with-friends");
export default function FriendsPage(){
 return <PublicShell current="/play-with-friends"><SeoJsonLd data={friendsFaqSchema}/>
  <section className="public-hero"><p>YOUR FRIENDS. YOUR TABLE.</p><h1>Play a card game online with friends.</h1><p>PILEHEADS is an original shedding card game for two to five players. Create a private browser table, invite your crew and try to avoid being the last one holding cards.</p><CampaignPlayLink className="public-cta" href="/play#private-table">Create a private table →</CampaignPlayLink></section>
  <h2>Start a private game in three steps</h2>
  <div className="public-steps">
   <article><h3>1. Choose your seats</h3><p>Open Friends in the play lobby. Enter a nickname and choose how many human players and bots will sit at the table, up to five total.</p></article>
   <article><h3>2. Invite your friends</h3><p>Create a room, then copy or share the private invitation. Your friends open the link, enter a nickname and join. They can also use the room code in the Friends lobby.</p></article>
   <article><h3>3. Play the pile</h3><p>Match or beat the pile, use action cards and shed all three layers of cards. The last player still holding cards loses.</p></article>
  </div>
  <h2>Two friends or a group of five?</h2>
  <div className="public-steps">
   <article><h3>Two players</h3><p>Set two human seats for a head-to-head table. SKIP is not used in two-player games.</p></article>
   <article><h3>Three to five players</h3><p>Choose your group size, or fill unoccupied seats with bots when you create the room.</p></article>
   <article><h3>Practice before inviting people</h3><p>Play against bots and learn the five action cards and 5 DOWN before starting your first private round.</p><CampaignPlayLink href="/play#solo-table">Practice solo →</CampaignPlayLink></article>
  </div>
  <h2>What makes PILEHEADS different?</h2><p>Traditional Shithead or Palace players will recognize the three-layer setup. Our dedicated deck adds five named actions and 5 DOWN, including DUMP, which can send the pile to a rival, and tactical SNAP and SLAM opportunities. It is an original game rather than an exact simulator of classic rules.</p>
  <p><Link href="/how-to-play">Read the PILEHEADS rules</Link> · <Link href="/guides/shithead-vs-pileheads">Compare with Shithead</Link> · <Link href="/strategy">Learn tactics</Link></p>
  <h2>Do we need to download anything?</h2><p>Private games are designed for the browser and need an internet connection. You can play ordinary private rounds without creating an account. Keep private room links within your group.</p>
  <h2>PILEHEADS questions, answered</h2>
  <h3>What is PILEHEADS?</h3><p>A tactical shedding card game inspired by Shithead and Palace, with a custom illustrated 58-card deck, five action types and 5 DOWN. The last player still holding cards loses.</p>
  <h3>How many players can play?</h3><p>2 to 5 players. Solo against bots, or a private room with friends. SKIP is not used in two-player games.</p>
  <h3>Is it free? Do I need an account or download?</h3><p>The online game is free in the browser. No download, and no account needed to start solo or friends games.</p>
  <h3>How long does a round take, and what age?</h3><p>About 10 to 20 minutes, ages 8 and up.</p>
  <h3>How is it different from Shithead?</h3><p>A purpose-built 58-card deck instead of a standard deck, five named actions, 5 DOWN restricts the next number to 1-5, DUMP sends the pile to a chosen opponent who can counter, plus SNAP and SLAM interrupts. A single 10 is an ordinary number, not a burn card.</p>
  <h3>Can I buy the physical deck?</h3><p>Not yet. It is in playtesting, pricing and release date have not been announced, and the update list is not a preorder.</p>
  <CampaignPlayLink className="public-cta" href="/play#private-table">Open the Friends lobby →</CampaignPlayLink><PlayButton/>
 <DeckShare url="https://pileheads.com/play-with-friends" title="Play PILEHEADS with friends" text="Create a private PILEHEADS table and invite your crew. Free in the browser, no account needed:"/></PublicShell>;
}
