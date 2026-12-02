import type {RoomGame} from "../lib/room";
import styles from "./round-recap.module.css";
const {pileheadEdition}=require("../lib/pilehead-edition.cjs") as {pileheadEdition:(kind:string,moves:number)=>{headline:string[]}|null};
type Recap={place:number;players:number;moves:number;ashesCount:number;mode:string};
const {roundRecap}=require("../lib/round-recap-core.cjs") as {roundRecap:(input:{phase:string;drill:boolean;players:number;me:number;finishedOrder:number[];loser:number|null;moves:number;ashesCount:number;bots:number;mode:string;publicMatch?:boolean})=>Recap|null};
export default function RoundRecap({game,me,mode,drill}:{game:RoomGame;me:number;mode:string;drill:boolean}){
 const recap=roundRecap({phase:game.phase,drill,players:game.players.length,me,finishedOrder:game.finishedOrder,loser:game.loser,moves:game.moves,ashesCount:game.ashesCount,bots:game.botSeats.length,mode,publicMatch:game.publicMatch});
 if(!recap)return <div className="results-stats"><span>{game.moves} plays</span><span>{game.ashesCount} cards burned</span><span>{game.players.length} players</span></div>;
 const edition=pileheadEdition(recap.place===1?"first":recap.place===recap.players?"loss":"escaped",recap.moves);
 return <section className={styles.recap} aria-label="Battle recap">
  <div className={styles.header}><h3>Battle recap</h3><span>{recap.mode}</span></div>
  {edition&&<div className={styles.edition}><p className={styles.masthead}>THE PILEHEAD TIMES <span>· ROUND EDITION</span></p><p className={styles.headline}>{edition.headline[0]}</p><p className={styles.deckline}>{edition.headline[1]}</p></div>}
  <dl className={styles.stats}>
   <div><dt>Your place</dt><dd>{recap.place}<small> / {recap.players}</small></dd></div>
   <div><dt>Table plays</dt><dd>{recap.moves}</dd></div>
   <div><dt>Cards burned</dt><dd>{recap.ashesCount}</dd></div>
  </dl>
 </section>;
}
