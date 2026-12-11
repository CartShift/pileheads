"use client";
import {useState} from "react";
import art from "../app/official-home.module.css";
import HomeCardFace from "./home-card-face";
import styles from "./move-examples.module.css";

// One accessible demo language for every headline move. The board is
// decorative (aria-hidden); the copy and the live result carry the meaning,
// so keyboard and screen-reader players get the same example as sighted ones.
const examples=[
 {id:"dump",name:"DUMP",title:"Make it their problem.",card:15,pile:[4,6,8],trigger:"Play DUMP",zone:"YOUR OPPONENT",outcome:"DUMP!",burst:"",burstDetail:"",keepsPile:false,description:"Send the existing pile to any active opponent. Watch out: their own DUMP can send it back.",result:"Your opponent received all three cards. DUMP itself is spent, and you play again unless they counter with a DUMP they already held."},
 {id:"burn",name:"BURN",title:"Burn it all.",card:14,pile:[4,6,8],trigger:"Play BURN",zone:"BURN PILE",outcome:"BURN!",burst:"POW!",burstDetail:"PILE CLEARED",keepsPile:false,description:"Clear the pile and immediately play again. A fresh start when you need it most.",result:"The pile and BURN are gone. It is your turn again."},
 {id:"slam",name:"SLAM",title:"Make a SLAM.",card:6,pile:[6,6,6],trigger:"Complete the SLAM",zone:"BURN PILE",outcome:"SLAM!",burst:"POW!",burstDetail:"4 MATCHING CARDS",keepsPile:false,description:"Complete four matching numbers to burn the pile, even out of turn.",result:"Four sevens! The pile burns and you take the turn."},
 {id:"snap",name:"SNAP",title:"Snap the fresh draw.",card:6,pile:[3,6],trigger:"SNAP the fresh 7",zone:"THE PILE GROWS",outcome:"SNAP!",burst:"SNAP!",burstDetail:"FRESH DRAW ONLY",keepsPile:true,description:"You played a 7 and drew another 7. Play that freshly drawn matching number immediately, before the next player acts. A matching card you already held does not count.",result:"SNAP! The freshly drawn 7 joins the pile before anyone else moves. SNAP alone does not steal the turn."},
 {id:"down-five",name:"5 DOWN",title:"Bring the ceiling down.",card:4,pile:[1,3],trigger:"Play 5 DOWN",zone:"NEXT NUMBER",outcome:"5 DOWN!",burst:"1–5",burstDetail:"NEXT NUMBER ONLY",keepsPile:true,description:"The pile asks for 4 or higher, so a 5 is legal. Play it and the next number must be 1–5: a 9 that was legal a moment ago no longer is.",result:"5 DOWN is on the pile. The next player must play a number from 1 to 5, or use a special card."}
] as const;
type Example=typeof examples[number];
function Face({index}:{index:number}){return <HomeCardFace index={index} className={art.card+" "+styles.face}/>;}
function Pile({example,complete=false}:{example:Example;complete?:boolean}){return <span className={styles.pile}>{[...example.pile,...(complete?[example.card]:[])].map((index,i)=><span className={styles.layer} key={i} style={{transform:"translate("+i*7+"px,"+(-i*3)+"px) rotate("+(-8+i*6)+"deg)"}}><Face index={index}/></span>)}</span>}
export default function MoveExamples(){
 const [active,setActive]=useState<Example["id"]>("dump");
 const [played,setPlayed]=useState(false);
 const e=examples.find(x=>x.id===active)!;
 return <div className={styles.demo} data-testid="move-examples">
   <div className={styles.choices} role="group" aria-label="Choose a move example">
    {examples.map(x=><button type="button" className={styles.choice} aria-pressed={x.id===active} aria-label={x.name+": "+x.title} key={x.id} onClick={()=>{setActive(x.id);setPlayed(false);}}><span aria-hidden="true" className={styles.choiceArt}><Face index={x.card}/></span><span><strong>{x.name}</strong><small>{x.title}</small></span></button>)}
   </div>
   <div className={styles.panel}>
    <div className={styles.copy}><p className={styles.eyebrow}>TRY A MOVE · INTERACTIVE EXAMPLE</p><h3>{e.title}</h3><p>{e.description}</p><button className={styles.trigger} type="button" aria-describedby="move-example-result" onClick={()=>setPlayed(x=>!x)}>{played?"Reset example":e.trigger}</button><p className={styles.result} id="move-example-result" role="status" aria-live="polite">{played?e.result:"See what happens when you play this move."}</p></div>
    <div className={styles.board} aria-hidden="true" data-move={active} data-played={played?"true":"false"}>
      <div className={styles.boardTop}><span>THE TABLE</span><strong>{played?e.outcome:"YOUR MOVE"}</strong></div>
      <div className={styles.zones}>
        <div className={styles.zone}><span>THE PILE</span><div className={styles.slot}>{played&&!e.keepsPile?<span className={styles.empty}>EMPTY</span>:<Pile example={e} complete={played&&e.keepsPile}/>}</div></div>
        <div className={styles.zone}><span>{e.zone}</span><div className={styles.slot}>{played?(e.id==="dump"?<span className={styles.arrival}><Pile example={e}/></span>:<span className={styles.burst}><span>{e.burst}</span><small>{e.burstDetail}</small></span>):<span className={styles.empty}>—</span>}</div></div>
      </div>
      <div className={styles.hand}><span>{played?"MOVE PLAYED":"YOUR CARD"}</span>{played?<span className={styles.spent}>✓</span>:<Face index={e.card}/>}</div>
    </div>
   </div>
 </div>;
}
