"use client";
import {useRef,useState,type CSSProperties,type PointerEvent} from "react";
import {CREW} from "../lib/crew";
import HomeCardFace from "./home-card-face";
import styles from "./card-showcase.module.css";

/** Pick a card and meet its character: the whole chapter takes the colour of
 * the chosen card. The big card leans towards a mouse; touch, keyboard and
 * reduced motion get the same content without the tilt. */
export default function CardShowcase({initial="burn",heading,children,className=""}:{initial?:string;heading:React.ReactNode;children?:React.ReactNode;className?:string}){
  const [active,setActive]=useState(initial);
  const [picked,setPicked]=useState(false);
  const card=useRef<HTMLDivElement>(null);
  const member=CREW.find(entry=>entry.id===active)??CREW[0];
  const lean=(event:PointerEvent<HTMLDivElement>)=>{
    if(event.pointerType!=="mouse"||!card.current)return;
    const box=event.currentTarget.getBoundingClientRect();
    const x=(event.clientX-box.left)/box.width,y=(event.clientY-box.top)/box.height;
    card.current.style.setProperty("--lean-x",((x-.5)*26).toFixed(1)+"deg");
    card.current.style.setProperty("--lean-y",((.5-y)*20).toFixed(1)+"deg");
    card.current.style.setProperty("--shine-x",(x*100).toFixed(0)+"%");
    card.current.style.setProperty("--shine-y",(y*100).toFixed(0)+"%");
  };
  const settle=()=>{for(const name of ["--lean-x","--lean-y","--shine-x","--shine-y"])card.current?.style.removeProperty(name);};
  return <div className={styles.showcase+" "+className} data-testid="card-showcase" data-picked={picked?"true":undefined} style={{"--ground":member.ground,"--glow":member.glow} as CSSProperties}>
    <div className={styles.rays} aria-hidden="true"/>
    <div className={styles.inner}>
      <div className={styles.heading}>{heading}</div>
      <div className={styles.spot} onPointerMove={lean} onPointerLeave={settle}>
        <p className={styles.title} key={"t"+member.id} data-length={member.label.length} aria-hidden="true">{member.label}</p>
        <div className={styles.lean} ref={card}>
          <div className={styles.deal} key={member.id}>
            <HomeCardFace index={member.face} label={member.alt} className={styles.card} sizes="(max-width: 700px) 230px, 380px"/>
            <span className={styles.shine} aria-hidden="true"/>
          </div>
        </div>
      </div>
      <div className={styles.about} aria-live="polite">
        <h3>{member.name}</h3>
        <p className={styles.bio}>{member.bio}</p>
        <p className={styles.rule}><strong>{member.label}</strong> {member.rule}</p>
        <p className={styles.copies}>{member.copies} in the deck</p>
        {children}
      </div>
      <div className={styles.roster} role="group" aria-label="Pick a card to meet">
        {CREW.map(entry=><button type="button" key={entry.id} aria-pressed={entry.id===member.id} aria-label={entry.label} style={{"--tile":entry.glow} as CSSProperties} onClick={()=>{setActive(entry.id);setPicked(true);}}>
          <HomeCardFace index={entry.face} className={styles.thumb} sizes="84px"/>
        </button>)}
      </div>
    </div>
  </div>;
}
