import type {ExtendedStats} from "../lib/extended-rivalry-client";
import styles from "./player-rivalry.module.css";
export default function RivalryScore({name,stats:s}:{name:string;stats:ExtendedStats}){
 return <div className={styles.panel}>
  <div className={styles.score}><div><small>YOU</small><strong>{s.higher}</strong></div><span aria-label="versus">VS</span><div><small>{name}</small><strong>{s.games-s.higher}</strong></div></div>
  {s.games>0?<><div className={styles.bar} aria-hidden="true"><div style={{width:100*s.higher/s.games+"%"}}/></div><p>{Math.round(100*s.higher/s.games)}% of shared rounds ranked higher · {s.games} encounters</p>
  <p>{s.streak===0?"No current streak.":s.streak===1?"You finished ahead last time.":s.streak===-1?`${name} finished ahead last time.`:s.streak>0?`You ranked higher in ${s.streak} consecutive rounds.`:`${name} ranked higher in ${Math.abs(s.streak)} consecutive rounds.`}</p>
  <div><p className={styles.note}>Last {s.recent.length} · newest first</p><div className={styles.recent} aria-label="Recent pairwise results, newest first">{s.recent.map((v,i)=><span key={i} data-win={v==="W"} aria-label={v==="W"?"Ranked higher":"Ranked lower"}>{v==="W"?"↑":"↓"}</span>)}</div></div></>:<p>No saved encounters yet.</p>}
  <p><strong>Head-to-head:</strong> {s.duelWins} wins / {s.duels-s.duelWins} losses</p><p><strong>Group games:</strong> ranked higher {s.groupHigher} of {s.groupGames}</p>
 </div>;
}
