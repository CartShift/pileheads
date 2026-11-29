"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";

const NAME_KEY="stack-next-display-name";

/** Local game preference only; never creates or updates a cloud identity. */
export default function DeviceNickname(){
 const router=useRouter();
 const [name,setName]=useState(""),[ready,setReady]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  try{setName((localStorage.getItem(NAME_KEY)||"").slice(0,24))}
  catch{setError("This browser could not read your local settings. You can still play.")}
  finally{setReady(true)}
 },[]);
 function save(play=false){
  const next=name.trim();
  if(!ready||!next||next.length>24)return;
  setSaved(false);setError("");
  try{localStorage.setItem(NAME_KEY,next)}
  catch{setError("Could not save your nickname on this device. Check browser storage and retry.");return}
  setName(next);setSaved(true);
  if(play)router.push("/play");
 }
 return <section aria-label="Device preferences">
  <h3>Your nickname on this device</h3>
  <p>No account needed. This nickname stays in this browser; it does not sync or earn XP.</p>
  <form className="hq-edit" onSubmit={e=>{e.preventDefault();save()}}>
   <label>Device nickname<input maxLength={24} required value={name} disabled={!ready} onChange={e=>{setName(e.target.value);setSaved(false)}}/></label>
   <div className="hq-actions"><button className="hq-secondary" type="submit" disabled={!ready||!name.trim()}>Save device nickname</button><button className="hq-secondary" type="button" disabled={!ready||!name.trim()} onClick={()=>save(true)}>Save and play →</button></div>
  </form>
  {saved&&<p className="hq-feedback" role="status">Nickname saved on this device.</p>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
