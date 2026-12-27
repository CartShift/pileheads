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
export default function SocialProof({entries=VERIFIED_SOCIAL_PROOF,home=false}:{entries?:readonly VerifiedProofEntry[];home?:boolean}={}){
  const verified=entries.filter(isVerified);
  const panelClass=styles.proof+(home?" "+styles.homeProof:"");
  // The homepage closes with its own playtest invitation, so an empty list
  // needs no second one there.
  if(!verified.length&&home)return null;
  if(!verified.length){
    return <section aria-label="Player feedback" className={panelClass}>
      <div className={styles.intro}>
        <p className={styles.kicker}>Join the playtest</p>
        <h2>Make your first move.</h2>
        <p>Grab your friends, play a few rounds and help shape the physical game. No player reviews have been published yet.</p>
      </div>
      <div className={styles.actions}>
        <Link href="/play" className={styles.primary}>Play online for free <span aria-hidden="true">→</span></Link>
        <a href="/pilehead/print.html" className={styles.secondary}>Print playtest cards</a>
        <Link href="/how-to-play" className={styles.secondary}>Read the rules</Link>
      </div>
    </section>;
  }
  return <section aria-label="What players say" className={panelClass}>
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
