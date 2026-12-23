"use client";
export default function PlayError({reset}:{reset:()=>void}){
  return <main className="game-shell stack-lobby"><section className="mode-card"><h1>The table could not load.</h1><p>Your saved match is not deleted. Try loading it again.</p><button className="primary-button" onClick={reset}>Try again</button> <a href="/">Back home</a></section></main>;
}
