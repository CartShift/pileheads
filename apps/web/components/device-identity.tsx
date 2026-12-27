"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import styles from "./device-identity.module.css";
type Item={id:string;name:string;needed:number;asset?:string};
type Selection={version:1;portrait:string;title:string};
const Academy=require("../lib/academy-core.cjs") as {KEY:string;decode:(raw:string|null)=>string[]};
const Core=require("../lib/device-identity-core.cjs") as {KEY:string;PORTRAITS:Item[];TITLES:Item[];decode:(raw:string|null,count:number)=>Selection};
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
export default function DeviceIdentity(){
 const [count,setCount]=useState(0),[choice,setChoice]=useState<Selection>(()=>Core.decode(null,0)),[message,setMessage]=useState("");
 useEffect(()=>{
  const refresh=()=>{const n=Academy.decode(read(Academy.KEY)).length;setCount(n);setChoice(Core.decode(read(Core.KEY),n))};
  refresh();window.addEventListener("storage",refresh);return()=>window.removeEventListener("storage",refresh);
 },[]);
 function equip(slot:"portrait"|"title",id:string){
  const next=Core.decode(JSON.stringify({...choice,[slot]:id}),count);setChoice(next);
  try{localStorage.setItem(Core.KEY,JSON.stringify(next));setMessage("Player card updated on this device.")}
  catch{setMessage("Preview updated. This browser could not save your choice.")}
 }
 function reset(){const next=Core.decode(null,count);setChoice(next);try{localStorage.removeItem(Core.KEY);setMessage("Device player card reset.")}catch{setMessage("Preview reset. Storage is unavailable.")}}
 const portrait=Core.PORTRAITS.find(p=>p.id===choice.portrait)||Core.PORTRAITS[0];
 const title=Core.TITLES.find(t=>t.id===choice.title)||Core.TITLES[0];
 return <section className="hq-panel hq-guest" id="hq-collection" data-player-portrait-picker="" aria-label="Device player card">
  <div className="hq-label">Saved on this device</div><h3>Make it yours.</h3>
  <div className={styles.preview}><img src={portrait.asset} alt="" width={100} height={100}/><div><strong>{title.name}</strong><small>{portrait.name} · Local player card</small><span>{count} / 9 Academy stamps</span></div></div>
  <p>Practice to collect original PILEHEADS character portraits and titles. This card is private to this browser, not a public profile or competitive rank.</p>
  <div className={styles.options} role="group" aria-label="Choose portrait">{Core.PORTRAITS.map(item=><button type="button" key={item.id} disabled={count<item.needed} aria-pressed={choice.portrait===item.id} onClick={()=>equip("portrait",item.id)}><img src={item.asset} width={48} height={48} alt=""/><strong>{item.name}</strong><small>{count<item.needed?`Requires ${item.needed} ${item.needed===1?"stamp":"stamps"}`:choice.portrait===item.id?"Equipped":"Available"}</small></button>)}</div>
  <div className={styles.titles} role="group" aria-label="Choose title">{Core.TITLES.map(item=><button type="button" key={item.id} disabled={count<item.needed} aria-pressed={choice.title===item.id} onClick={()=>equip("title",item.id)}>{item.name}<small>{count<item.needed?`Requires ${item.needed} ${item.needed===1?"stamp":"stamps"}`:choice.title===item.id?"Equipped":"Available"}</small></button>)}</div>
  <div className="hq-actions"><Link href="/play#practice-drills" className="hq-secondary">Visit the Academy →</Link><button type="button" className="learn-button" onClick={reset}>Reset device player card</button></div>
  {message&&<p role="status">{message}</p>}
 </section>;
}
