import type { CSSProperties } from "react";

const COLORS = ["#ffd15a", "#ff5840", "#12a596", "#ffb7dd", "#fff0cf", "#8f5bd0"];
// A fixed arrangement: no randomness during render, and no timers to clean up.
const PIECES = Array.from({length: 44}, (_, i) => ({
  "--x": ((i * 61.8) % 100) + "%", "--drift": (((i * 37) % 17) - 8) * 9 + "px",
  "--turn": (i % 2 ? 1 : -1) * (300 + (i * 53) % 420) + "deg", "--delay": ((i * 29) % 70) * 10 + "ms",
  "--fall": 1900 + ((i * 47) % 90) * 10 + "ms", background: COLORS[i % COLORS.length],
  width: 7 + (i % 3) * 3 + "px", height: 10 + (i % 4) * 3 + "px"
}) as CSSProperties);

/** One short shower for finishing first. Decorative, once, never interactive. */
export default function VictoryConfetti() {
  return <div className="victory-confetti" aria-hidden="true">{PIECES.map((style, i) => <i key={i} style={style}/>)}</div>;
}
