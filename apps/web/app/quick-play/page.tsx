"use client";
import {useEffect} from "react";
// Compatibility for bookmarks and already printed/shared links.
// Static export cannot use a server-side Next redirect.
export default function LegacyQuickPlayPage(){
 useEffect(()=>{window.location.replace("/play#online-table")},[]);
 return <main className="game-shell stack-lobby"><p>Quick Play has moved to the game lobby.</p><a href="/play#online-table">Open Quick Play</a></main>;
}
