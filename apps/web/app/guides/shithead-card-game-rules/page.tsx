import Link from "../../../components/scene-link";
import {routeMetadata} from "../../../lib/seo";
import {PublicShell,PlayButton} from "../../../components/public-guide";

export const metadata=routeMetadata("/guides/shithead-card-game-rules");

export default function ClassicRules(){
 return <PublicShell current="/guides/shithead-card-game-rules">
  <section className="public-hero"><p>THE CLASSIC GAME, EXPLAINED</p><h1>How to play Shithead (Palace)</h1><p>Shithead, sometimes called Palace or Karma, is a standard-deck game where the last person with cards loses. This guide explains one common version; agree on house rules before dealing.</p></section>
  <h2>What you need</h2><p>Use a regular 52-card deck without jokers. Two to five players can play this version. Suits do not affect ordinary plays.</p>
  <h2>Deal nine cards to each player</h2>
  <div className="public-steps">
   <article><h3>Three hidden cards</h3><p>Place three cards face down in front of each player. Leave them unseen until the final stage.</p></article>
   <article><h3>Three visible cards</h3><p>Cover each hidden card with one face-up card. Before starting, exchange cards between your hand and this row to prepare for the endgame.</p></article>
   <article><h3>Three cards in hand</h3><p>Give each player three private cards. Put the remaining deck in the middle as the draw stock.</p></article>
  </div>
  <h2>Taking turns</h2><p>Agree on a starting rule, such as the player with the first exposed three. Play one card or a group of the same rank. Ordinary cards must match or exceed the current rank; aces are high. After a successful turn, draw until you have at least three cards in hand, if stock remains. If you cannot play, take the pile into your hand and let the next player start fresh.</p>
  <div className="public-steps"><article><h3>Example: an eight on the pile</h3><p>A nine, queen or another eight can follow. A six normally cannot. Two matching nines can be played together; replenish your hand from the stock afterward.</p></article><article><h3>Example: a blocked hand</h3><p>If you have only a four and a six against an ace, pick up the pile unless your agreed rules give one of your cards a special power.</p></article></div>
  <h2>Special cards in this version</h2>
  <div className="public-steps"><article><h3>2 — reset</h3><p>A two can follow any rank and allows the next player to start with any rank.</p></article><article><h3>10 — clear the pile</h3><p>A ten removes the accumulated pile from the round. The player who cleared it starts a fresh pile.</p></article><article><h3>Four matching cards</h3><p>Completing four consecutive cards of the same rank clears the pile in this ruleset. The player completing the set leads again.</p></article></div>
  <p>Other groups give special powers to ranks such as 3, 5, 7 or 8. Do not mix different variants without agreeing beforehand.</p>
  <h2>Finish your three layers</h2><p>After the stock runs out, empty your hand before playing the visible table cards. In the version described here, if no visible card can be played, add one of them to the pile before collecting it. When both hand and visible row are empty, reveal one hidden card on your turn. If it is illegal, collect it with the pile and return to hand play. A player with no remaining cards is safe; the last person holding cards loses.</p>
  <h2>Try a different take on the same idea</h2><p>PILEHEADS is our illustrated take on the traditional shedding game, with a world and ruleset of its own. It uses a dedicated 58-card deck, five named actions, 5 DOWN and tactical SNAP, SLAM and Counter DUMP moves. Play against bots or bring friends to your browser table.</p><PlayButton/>
  <p><Link href="/guides/shithead-vs-pileheads">Compare the two games</Link> · <Link href="/how-to-play">Learn PILEHEADS rules</Link> · <Link href="/strategy">Explore PILEHEADS tactics</Link></p>
  <h2>Further reading</h2><p>For detailed traditional rules and alternative house rules, see <a href="https://www.pagat.com/beating/shithead.html">Pagat's Shithead reference</a> and its linked variations.</p>
 </PublicShell>;
}
