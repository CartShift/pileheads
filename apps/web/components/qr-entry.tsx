import {GameRoomHeader} from "./site-header";
import Link from "next/link";
import styles from "./qr-entry.module.css";
const {playLink}=require("../lib/qr-links.cjs") as {playLink:(kind:string)=>string};
const content={
 packaging:{eyebrow:"ONE PILE. ONE LOSER.",title:"The chaos starts here.",description:"Try the illustrated card game right now. Challenge bots or invite your friends. No download or account needed."},
 community:{eyebrow:"WELCOME TO THE PILE",title:"Your next game night starts here.",description:"Bring the chaos online, challenge your friends, or make your player profile."},
 retail:{eyebrow:"DISCOVER PILEHEADS",title:"Meet your new game-night obsession.",description:"Try the game online before choosing the original physical deck."},
 creator:{eyebrow:"YOU FOUND THE PILE",title:"Think you can handle the chaos?",description:"Jump into a free game and bring your friends along."}
} as const;
export default function QrEntry({kind}:{kind:keyof typeof content}){
 const c=content[kind];
 return <div className="launch-public game-world game-world-public"><GameRoomHeader skipTo="game-world-content"/><main className={styles.main} id="game-world-content" tabIndex={-1}>
 <section className={styles.hero}><div><p className={styles.eyebrow}>{c.eyebrow}</p><h1>{c.title}</h1><p>{c.description}</p>
 <a className="public-cta" href={playLink(kind)+"#play-bot"}>Play free now</a>
 <div className={styles.links}><Link href="/how-to-play">How to play</Link><Link href="/shop">Explore the deck</Link></div>
 </div><img src="/stack-media/pile-city/mascot-hero.webp" alt="" width={327} height={365}/></section>
 <section className={styles.owners}><h2>Already have the physical game?</h2><p>Make your player profile and check whether your deck includes an owner code.</p><div className={styles.links}><Link href="/profile">Player profile</Link><Link href="/redeem">Redeem an owner code</Link></div></section>
 </main></div>
}
