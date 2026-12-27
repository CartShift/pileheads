"use client";
import {useEffect,useState} from "react";
import {GameRoomHeader} from "./site-header";
import styles from "./qr-entry.module.css";
const Social=require("../lib/social-invite.cjs") as {roomFromSearch:(s:string)=>string|null;acceptUrl:(s:string)=>string};
export default function ChallengeEntry(){
 const [entry,setEntry]=useState<{valid:boolean;href:string}|null>(null);
 useEffect(()=>{const s=window.location.search;setEntry({valid:!!Social.roomFromSearch(s),href:Social.acceptUrl(s)})},[]);
 return <div className="launch-public game-world game-world-public"><GameRoomHeader skipTo="challenge-content"/><main id="challenge-content" className={styles.main} tabIndex={-1}><section className={styles.hero}><div><p className={styles.eyebrow}>PILEHEADS • FRIEND CHALLENGE</p><h1>Think you can beat me?</h1><p>{entry?.valid===false?"This invitation is incomplete. Ask your friend for a fresh link or join another table.":"Someone wants you at their table. Accept the challenge and see who ends up with the pile."}</p>{entry?<a className="public-cta" href={entry.href}>{entry.valid?"Accept challenge":"Find a table"} →</a>:<p role="status">Checking invitation…</p>}<p>Free to play. No account or download required.</p><div className={styles.links}><a href="/how-to-play">Learn the rules</a><a href="/play">Play solo or find a rival</a></div></div><img src="/stack-media/pile-city/mascot-hero.webp" width={327} height={365} alt=""/></section></main></div>
}
