import {routeMetadata} from "../../lib/seo";
import SiteHeader from "../../components/site-header";
import Link from "../../components/scene-link";
import PlayerProfile from "../../components/player-profile";
import AccountPanel from "../../components/account-panel";
import DeviceIdentity from "../../components/device-identity";
import LocalTrophies from "../../components/local-trophies";
import "./player-hq.css";
export const metadata = routeMetadata("/profile");
export default function ProfilePage(){
 return <main className="game-shell stack-lobby player-hq" data-ge5-scene="club">
  <SiteHeader current="/profile" skipTo="player-hq-content"/>
  <div className="hq-content" id="player-hq-content" tabIndex={-1}>
   <div className="hq-kicker"><span>THE PLAYER CLUB / 01</span><Link href="/play">Back to the table →</Link></div>
   <h1 className="hq-title">Player <em>HQ.</em></h1>
   <AccountPanel/>
   <DeviceIdentity/>
   <LocalTrophies/>
   <PlayerProfile/>
   <footer className="hq-footer"><span>YOUR TABLE. YOUR CALL.</span><nav aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/impressum">Impressum</Link></nav></footer>
  </div>
 </main>;
}
