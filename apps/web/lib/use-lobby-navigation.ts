"use client";

import { useEffect, useState } from "react";
import { offlineEnabled } from "../components/offline-control";

/** Lobby navigation does not mutate or own game state. */
export function useLobbyNavigation() {
  const [offlineNetwork,setOfflineNetwork]=useState(false);
  useEffect(()=>{
    if(!offlineEnabled)return;
    const detect=()=>setOfflineNetwork(!navigator.onLine);
    detect();
    window.addEventListener("online",detect);window.addEventListener("offline",detect);
    return()=>{window.removeEventListener("online",detect);window.removeEventListener("offline",detect);};
  },[]);
  const [lobbyMode,setLobbyMode]=useState<"solo"|"friends"|"online">("solo");
  const visibleLobbyMode=offlineNetwork?"solo":lobbyMode;
  // Fragment links remain shareable; invitation URLs still use their own
  // dedicated form. No navigation or game state changes when switching modes.
  useEffect(()=>{
    const sync=()=>{
      const hash=window.location.hash;
      if(hash==="#private-table")setLobbyMode("friends");
      else if(hash==="#online-table")setLobbyMode("online");
      else if(hash==="#solo-table"||hash==="#practice-drills")setLobbyMode("solo");
    };
    sync();
    window.addEventListener("hashchange",sync);
    return()=>window.removeEventListener("hashchange",sync);
  },[]);
  function selectLobbyMode(next:"solo"|"friends"|"online"){
    setLobbyMode(next);
    const hash=next==="friends"?"#private-table":next==="online"?"#online-table":"#solo-table";
    if(window.location.hash!==hash)history.replaceState(history.state,"",hash);
  }
  return { offlineNetwork, visibleLobbyMode, selectLobbyMode, setLobbyMode };
}
