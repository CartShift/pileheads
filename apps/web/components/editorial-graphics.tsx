import {PublicCard} from "./public-guide";
import styles from "./editorial-graphics.module.css";

function Cards({ranks,fan=false}:{ranks:readonly number[];fan?:boolean}){
 return <div className={styles.cards+(fan?" "+styles.fan:"")}>{ranks.map((rank,i)=><PublicCard key={i} index={rank<0?-1:rank-1} label={rank<0?"Face-down card":"Number "+rank}/>)}</div>;
}
function Arrow({back=false}:{back?:boolean}){return <span className={styles.arrow} aria-hidden="true">{back?"←":"→"}</span>}
function Step({number,title,children}:{number:string;title:string;children:React.ReactNode}){
 return <div className={styles.step}><div className={styles.stepLabel}><span>{number}</span><strong>{title}</strong></div>{children}</div>
}
export function ThreeLayersIllustration(){
 return <figure className={styles.figure} data-testid="three-layers-illustration" aria-label="Three card layers in play order">
  <div className={styles.kicker}>YOUR NINE STARTING CARDS</div>
  <div className={styles.layers}>
   <Step number="1" title="Hand"><Cards ranks={[2,5,8]} fan/><p>Play first. Refill to three while stock lasts.</p></Step>
   <Step number="2" title="Face-up"><Cards ranks={[4,7,10]}/><p>Play when stock and hand are empty.</p></Step>
   <Step number="3" title="Face-down"><Cards ranks={[-1,-1,-1]}/><p>Reveal one at a time, last.</p></Step>
  </div>
  <figcaption className={styles.note}>A matching final hand may combine with face-up cards once the stock is empty (up to four). An illegal blind flip means picking up the pile.</figcaption>
 </figure>
}
export function SnapIllustration(){
 return <figure className={styles.figure} data-testid="snap-illustration" aria-label="SNAP example">
  <div className={styles.kicker}>SNAP · FRESHLY DRAWN MATCH</div>
  <div className={styles.sequence}>
   <Step number="1" title="Play"><Cards ranks={[7]}/><p>Play a seven.</p></Step>
   <Arrow/>
   <Step number="2" title="Draw"><Cards ranks={[7]}/><p>Draw another seven during that move.</p></Step>
   <Arrow/>
   <Step number="3" title="SNAP"><Cards ranks={[7,7]} fan/><p>Play the new match before the next player acts.</p></Step>
  </div><figcaption className={styles.note}>Only a freshly drawn matching number qualifies; SNAP alone does not steal the turn.</figcaption>
 </figure>
}
export function SlamIllustration(){
 return <figure className={styles.figure} data-testid="slam-illustration" aria-label="SLAM example">
  <div className={styles.kicker}>SLAM · FOUR OF A KIND</div>
  <div className={styles.sequence}>
   <Step number="1" title="Three on top"><Cards ranks={[7,7,7]} fan/><p>Three consecutive sevens on the pile.</p></Step>
   <Arrow/>
   <Step number="2" title="Fourth match"><Cards ranks={[7]}/><p>Play the fourth from your active visible layer.</p></Step>
   <Arrow/>
   <Step number="3" title="BURN!"><svg className={styles.burst} viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 60 31 84 14 76 41 98 50 76 60 88 86 60 76 50 98 39 76 12 88 25 61 2 50 26 40 14 14 40 29Z" fill="#f6c32c" stroke="#28231b" strokeWidth="3"/><path d="M51 20C66 43 76 54 68 70 60 88 32 84 30 65 28 51 39 43 40 35 42 46 49 48 51 20Z" fill="#ce302d" stroke="#28231b" strokeWidth="2"/><path d="M50 49C63 66 57 77 48 76 40 73 39 63 50 49Z" fill="#fff1d2"/></svg><p>Clear the pile and take the turn.</p></Step>
  </div><figcaption className={styles.note}>You can also SLAM all four matching copies from your active visible layer onto a nonempty pile. No blind cards.</figcaption>
 </figure>
}
export function DumpCounterIllustration(){
 return <figure className={styles.figure} data-testid="dump-counter-illustration" aria-label="DUMP and Counter-DUMP example">
  <div className={styles.kicker}>DUMP · CHOOSE YOUR RIVAL</div>
  <div className={styles.dumpFlow}>
   <div className={styles.player}><span>A</span><strong>Player A</strong><PublicCard index={15} label="DUMP action card"/></div>
   <div className={styles.transfer}><div className={styles.forward}>DUMP <Arrow/></div><Cards ranks={[4,6,8]} fan/><small>Existing pile only</small><div className={styles.backward}><Arrow back/> COUNTER-DUMP</div></div>
   <div className={styles.player}><span>B</span><strong>Player B</strong><PublicCard index={15} label="DUMP already held by Player B"/></div>
  </div>
  <figcaption className={styles.note}>A sends the existing pile to B and discards DUMP. If B already held DUMP, B may return the received cards and take the next turn, or keep them.</figcaption>
 </figure>
}
