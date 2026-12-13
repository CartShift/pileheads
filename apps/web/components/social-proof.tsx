import Link from "./scene-link";
import styles from "./social-proof.module.css";

/** A player quote that may be published as social proof. An entry belongs
 * here only when every field is backed by a real, checkable record: the
 * exact words, who said them, where they can be verified, and the date the
 * operator verified them and confirmed permission to publish. */
export type VerifiedProofEntry={
  quote:string;
  attribution:string;
  context?:string;
  sourceUrl?:string;
  verifiedAt:string;
};

/** Verified player quotes. Intentionally empty: as of the 2026-12-11 deep
 * review there are no recorded player sessions, reviews or publishable
 * quotes, and the mockup testimonials in the artwork history must never be
 * presented as real. Add an entry only with a real quote, attribution,
 * source and verification date; the section below then switches from the
 * honest playtest invitation to the quotes automatically. */
export const VERIFIED_SOCIAL_PROOF:readonly VerifiedProofEntry[]=[];

function isVerified(entry:VerifiedProofEntry):boolean{
  return Boolean(
    entry.quote.trim()&&entry.attribution.trim()&&
    /^\d{4}-\d{2}-\d{2}$/.test(entry.verifiedAt)&&
    (!entry.sourceUrl||entry.sourceUrl.startsWith("https://"))
  );
}

/** Data-driven social proof. Renders quotes only when verified entries
 * exist; otherwise it says plainly that there are none yet and invites the
 * visitor to playtest instead of inventing praise, counts or ratings. */
export default function SocialProof({entries=VERIFIED_SOCIAL_PROOF}:{entries?:readonly VerifiedProofEntry[]}={}){
  const verified=entries.filter(isVerified);
  if(!verified.length){
    return <section aria-label="Player feedback" className={styles.proof}>
      <h2>No reviews to show yet. Help us earn the first ones.</h2>
      <p>
        PILEHEADS is still in playtesting, so we have no published player
        reviews, ratings or quotes to show you, and we would rather say that
        plainly than decorate this page with invented praise.
      </p>
      <p>
        Play the same 58-card game online for free, or print the playtest
        cards for your table. Real first impressions from real games are how
        this section will eventually be filled.
      </p>
      <p className={styles.actions}>
        <Link href="/play" className="public-cta">Play online for free</Link>
        <a href="/pilehead/print.html" className="public-cta">Print playtest cards</a>
        <Link href="/how-to-play" className="public-cta">Read the rules</Link>
      </p>
    </section>;
  }
  return <section aria-label="What players say" className={styles.proof}>
    <h2>What players say</h2>
    <ul className={styles.quotes}>
      {verified.map(entry=><li key={`${entry.attribution}-${entry.verifiedAt}-${entry.quote}`}>
        <figure>
          <blockquote><p>“{entry.quote}”</p></blockquote>
          <figcaption>
            {entry.attribution}
            {entry.context?<> · {entry.context}</>:null}
            {entry.sourceUrl?<> · <a href={entry.sourceUrl} target="_blank" rel="noreferrer">Source</a></>:null}
          </figcaption>
        </figure>
      </li>)}
    </ul>
  </section>;
}
