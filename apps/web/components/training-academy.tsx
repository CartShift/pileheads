"use client";
import styles from "./training-academy.module.css";
type Id="snap" | "slam" | "counter" | "reset" | "ghost" | "down-five" | "skip" | "burn" | "dump";
type Drill={id:Id;label:string;description:string};
export default function TrainingAcademy({drills,completed,choice,onChoice,onStart}:{drills:Drill[];completed:Id[];choice:Id;onChoice:(id:Id)=>void;onStart:()=>void}){
 const count=drills.filter(d=>completed.includes(d.id)).length;
 const nextLesson=drills.find(d=>!completed.includes(d.id));
 return <details className="drill-picker" id="practice-drills" tabIndex={-1}>
  <summary><span className={styles.summaryTitle}>Training Academy</span><span className={styles.summaryDetail}><span>Practice a special move</span> · {count}/{drills.length}</span></summary>
  <section className={styles.academy} aria-label="Training Academy">
   <div className={styles.heading}><strong>Training Academy</strong><span>{count} / {drills.length} mastered</span></div>
   <div className={styles.track} aria-hidden="true"><span style={{width:count/drills.length*100+"%"}}/></div>
   <p>{count===drills.length?"All current drills mastered. Replay whenever you want.":"Learn every action card and tactical interrupt at your own pace."}</p>
   {nextLesson&&nextLesson.id!==choice&&<button className="learn-button" type="button" onClick={()=>onChoice(nextLesson.id)}>Choose next unmastered lesson: {nextLesson.label}</button>}
   <ol className={styles.lessons}>{drills.map((d,i)=><li key={d.id} data-mastered={completed.includes(d.id)}><button type="button" aria-pressed={choice===d.id} onClick={()=>onChoice(d.id)}><span className={styles.stamp} aria-hidden="true">{completed.includes(d.id)?"✓":String(i+1).padStart(2,"0")}</span><span><strong>{d.label}</strong><small>{completed.includes(d.id)?"Mastered":"Ready to learn"}</small></span></button></li>)}</ol>
   <label>Special move drill <select value={choice} onChange={e=>onChoice(e.target.value as Id)}>{drills.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
   <small aria-live="polite">{drills.find(d=>d.id===choice)?.description}</small>
   <small>No pressure: the bot waits for your first action. Your saved game stays untouched.</small>
   <button className="learn-button" type="button" onClick={onStart}>Practice special move</button>
   <small>Mastery is stored on this device when storage is available. It is not account XP or a competitive reward.</small>
  </section>
 </details>;
}
