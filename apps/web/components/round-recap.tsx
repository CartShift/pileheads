import type {RoomGame} from "../lib/room";
import styles from "./round-recap.module.css";
import ResultShare from "./result-share";
const {roundSignature}=require("../lib/round-signature.cjs") as {roundSignature:(input:{phase:string;drill:boolean;me:number;players:number;moves:number;events:RoomGame["events"];ruleSet?:string})=>{id:string;name:string;quip:string;count:number;eligible:number}|null};
const {signatureShare}=require("../lib/result-share-core.cjs") as {signatureShare:(id:string)=>{title:string;text:string;url:string}|null};
const {pileheadEdition}=require("../lib/pilehead-edition.cjs") as {pileheadEdition:(kind:string,moves:number)=>{headline:string[]}|null};
type Recap={place:number;players:number;moves:number;ashesCount:number;mode:string};
const {roundRecap}=require("../lib/round-recap-core.cjs") as {roundRecap:(input:{phase:string;drill:boolean;players:number;me:number;finishedOrder:number[];loser:number|null;moves:number;ashesCount:number;bots:number;mode:string;publicMatch?:boolean})=>Recap|null};
export default function RoundRecap({game,me,mode,drill}:{game:RoomGame;me:number;mode:string;drill:boolean}){
 const recap=roundRecap({phase:game.phase,drill,players:game.players.length,me,finishedOrder:game.finishedOrder,loser:game.loser,moves:game.moves,ashesCount:game.ashesCount,bots:game.botSeats.length,mode,publicMatch:game.publicMatch});
 if(!recap)return <div className="results-stats"><span>{game.moves} {game.moves===1?"play":"plays"}</span><span>{game.ashesCount} {game.ashesCount===1?"card":"cards"} burned</span><span>{game.players.length} {game.players.length===1?"player":"players"}</span></div>;
 const edition=pileheadEdition(recap.place===1?"first":recap.place===recap.players?"loss":"escaped",recap.moves);
 const signature=roundSignature({phase:game.phase,drill,me,players:game.players.length,moves:game.moves,events:game.events,ruleSet:game.ruleSet});
 const share=signature?signatureShare(signature.id):null;
 return <section className={styles.recap} aria-label="Battle recap">
  <div className={styles.header}><h3>Battle recap</h3><span>{recap.mode}</span></div>
  <dl className={styles.stats}>
   <div><dt>Your place</dt><dd>{recap.place}<small> / {recap.players}</small></dd></div>
   <div><dt>Table plays</dt><dd>{recap.moves}</dd></div>
   <div><dt>Cards burned</dt><dd>{recap.ashesCount}</dd></div>
  </dl>
  {(edition||signature)&&<details className={styles.highlights}>
   <summary>Round highlights</summary>
   {edition&&<div className={styles.edition}><p className={styles.masthead}>THE PILEHEAD TIMES <span>· ROUND EDITION</span></p><p className={styles.headline}>{edition.headline[0]}</p><p className={styles.deckline}>{edition.headline[1]}</p></div>}
   {signature&&<div className={styles.signature} aria-label="Your round signature">
   <div><p className={styles.masthead}>FIND YOUR PILEHEAD · THIS ROUND</p><h4>{signature.name}</h4><p>{signature.quip} {signature.count} matching moves in this round.</p><small>A playful match, not a permanent player type.</small></div>
   {share&&<ResultShare payload={share} label="Share my Pilehead"/>}
   </div>}
  </details>}
 </section>;
}
