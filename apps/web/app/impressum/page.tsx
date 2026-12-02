import {routeMetadata} from "../../lib/seo";
import Link from "next/link";
import {GameRoomHeader} from "../../components/site-header";
import OperatorContact from "../../components/operator-contact";
import styles from "../privacy/privacy.module.css";

export const metadata = routeMetadata("/impressum");
export default function ImpressumPage(){
 return <main className="game-shell stack-lobby game-world game-world-legal">
  <GameRoomHeader/>
  <article className={styles.document} aria-labelledby="impressum-title" lang="de">
   <Link href="/">← PILEHEADS</Link>
   <p className={styles.eyebrow}>ANBIETERKENNZEICHNUNG</p>
   <h1 id="impressum-title">Impressum</h1>
   <h2>Angaben zum Anbieter</h2>
   <p>PILEHEADS wird von einer natürlichen Person betrieben.</p>
   <OperatorContact/>
   <p>Kontakt für Fragen zum Spiel, rechtliche Anliegen und Datenschutz: über die oben genannte E-Mail-Adresse oder postalisch.</p>
   <p><Link href="/privacy">Datenschutz / Privacy notice</Link> · <Link href="/terms">Terms of use</Link></p>
  </article>
 </main>;
}
