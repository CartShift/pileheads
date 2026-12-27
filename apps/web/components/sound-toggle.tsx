"use client";
import type { useGameFeedback } from "../lib/use-game-feedback";

/** One tap to hear the table. Sound stays off until the player asks for it. */
export default function SoundToggle({feedback, labelled = false}: {feedback: ReturnType<typeof useGameFeedback>; labelled?: boolean}) {
  const on = feedback.soundEnabled;
  return <button type="button" className={labelled ? "exit-button" : "sound-toggle"} aria-pressed={on}
    aria-label="Sound" title={on ? "Turn sound off" : "Turn sound on"} onClick={() => feedback.changeSound(!on)}>
    {labelled ? (on ? "Sound: on" : "Sound: off") : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>
      {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/> : <path d="m16 9.5 5 5m0-5-5 5"/>}
    </svg>}
  </button>;
}
