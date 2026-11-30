"use client";
import {useState} from "react";
const URL="https://pileheads.com/play";
export default function CrewChallenge(){
 const [status,setStatus]=useState("");
 const text="Fancy a PILEHEADS showdown? Let's play a private table. "+URL;
 async function share(){
  if(typeof navigator.share==="function"){try{await navigator.share({title:"PILEHEADS showdown",text:"Fancy a PILEHEADS showdown? Let's play a private table.",url:URL});return}catch(e){if(e instanceof Error&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(text);setStatus("Challenge copied. Send it to your crew.")}
  catch{setStatus("Copy this invitation: "+text)}
 }
 return <div><button type="button" className="hq-secondary" onClick={()=>void share()}>Share a friendly challenge</button><small>Share a general play link, not a private room or friend code.</small>{status&&<p role="status">{status}</p>}</div>;
}
