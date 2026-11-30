"use client";
import styles from "./local-trophies.module.css";
const Core=require("../lib/local-trophies-core.cjs") as {TROPHIES:{id:string;name:string}[]};
export default function LocalTrophyReveal({ids}:{ids:string[]}){
 const trophies=Core.TROPHIES.filter(t=>ids.includes(t.id));
 if(!trophies.length)return null;
 return <section className={styles.reveal} aria-label="New local trophies"><strong>Local trophies unlocked</strong><ul>{trophies.map(t=><li key={t.id}>★ {t.name}</li>)}</ul><small>Saved on this device · No account XP</small></section>;
}
