"use client";
import {useEffect,useRef,useState} from "react";
type Block={id:string;createdAt:string};
type Reason="harassment"|"suspected_cheating"|"disruptive_play"|"other";
type Action={action:"block";offer:string}|{action:"report";offer:string;reason:Reason}|{action:"list-blocks";after?:string}|{action:"unblock";blockId:string};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function QuickPlaySafety({offer,disabled}:{offer?:string;disabled:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[reason,setReason]=useState<Reason>("harassment"),[confirm,setConfirm]=useState<"block"|"report"|null>(null);
 const [blocks,setBlocks]=useState<Block[]|null>(null),[next,setNext]=useState<string|null>(null);
 const lock=useRef(false),controller=useRef<AbortController|null>(null),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;controller.current?.abort()}},[]);
 async function request(action:Action){
  if(lock.current||disabled)return;
  lock.current=true;setBusy(true);setError("");setMessage("");
  const c=new AbortController();controller.current=c;
  const timer=setTimeout(()=>c.abort(),10000);
  try{
   const res=await fetch("/api/matchmaking",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),signal:c.signal});
   if(!res.ok)throw Error(res.status===409?"This match or block is no longer available. Refresh your status or block list.":"Could not confirm the action. Refresh or retry.");
   const data=await res.json();if(data.ok!==true)throw Error("Could not confirm the action.");
   if(!mounted.current)return;
   if(action.action==="list-blocks"){
    if(!Array.isArray(data.blocks)||data.blocks.length>50||!data.blocks.every((b:Block)=>b&&typeof b.id==="string"&&UUID.test(b.id)&&typeof b.createdAt==="string"&&Number.isFinite(Date.parse(b.createdAt)))||(data.next!==null&&(typeof data.next!=="string"||!UUID.test(data.next))))throw Error("Invalid block list.");
    setBlocks(data.blocks);setNext(data.next);
   }else if(action.action==="unblock"){
    setBlocks(old=>old?.filter(b=>b.id!==action.blockId)??null);setMessage("Block removed.");
   }else{
    setConfirm(null);setMessage(action.action==="block"?"Opponent blocked for future matchmaking.":"Report received. A repeat report does not replace the first.");
    if(action.action==="block"){setBlocks(null);setNext(null)}
   }
  }catch(e){if(mounted.current)setError(e instanceof Error&&e.name!=="AbortError"?e.message:"Request interrupted. Refresh or retry.")}
  finally{clearTimeout(timer);if(controller.current===c)controller.current=null;lock.current=false;if(mounted.current)setBusy(false)}
 }
 const locked=busy||disabled;
 return <section aria-label="Player safety">
  <details><summary>Player safety</summary>
   <p>Blocking affects future Quick Play matches, not this table. Reports are reviewed separately; they do not automatically penalize anyone.</p>
   {offer&&<>
    <button className="learn-button" type="button" disabled={locked} onClick={()=>{setConfirm("block");setMessage("");setError("")}}>Block opponent</button>
    <button className="learn-button" type="button" disabled={locked} onClick={()=>{setConfirm("report");setMessage("");setError("")}}>Report opponent</button>
    {confirm&&<div>
     {confirm==="report"?<label>Report reason<select value={reason} onChange={e=>setReason(e.target.value as Reason)} disabled={locked}>
      <option value="harassment">Harassment</option><option value="suspected_cheating">Suspected cheating</option><option value="disruptive_play">Disruptive play</option><option value="other">Other</option>
     </select></label>:<p>You will not be matched with this opponent again while the block remains.</p>}
     <button className="cta" type="button" disabled={locked} onClick={()=>void request(confirm==="block"?{action:"block",offer}:{action:"report",offer,reason})}>{confirm==="block"?"Confirm block":"Submit report"}</button>
     <button className="learn-button" type="button" disabled={locked} onClick={()=>setConfirm(null)}>Cancel safety action</button>
    </div>}
   </>}
   <button className="learn-button" type="button" disabled={locked} onClick={()=>void request({action:"list-blocks"})}>{blocks===null?"Manage blocked opponents":"Refresh blocked opponents"}</button>
   {blocks!==null&&<div aria-label="Blocked opponents">
    {blocks.length===0?<p>No blocked opponents on this page.</p>:<ul>{blocks.map(b=><li key={b.id}>Blocked {new Date(b.createdAt).toLocaleDateString()} · {b.id.slice(0,8)} <button className="learn-button" type="button" disabled={locked} onClick={()=>void request({action:"unblock",blockId:b.id})} aria-label={"Unblock opponent "+b.id.slice(0,8)}>Unblock</button></li>)}</ul>}
    {next&&<button className="learn-button" type="button" disabled={locked} onClick={()=>void request({action:"list-blocks",after:next})}>Next blocked opponents</button>}
   </div>}
   {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
  </details>
 </section>;
}
