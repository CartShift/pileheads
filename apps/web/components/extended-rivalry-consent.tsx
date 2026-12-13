"use client";
import {useState} from "react";
import {useExtendedRequest,type Reply} from "../lib/extended-rivalry-client";
import RivalryScore from "./rivalry-score";
export default function ExtendedRivalryConsent({friend,enabled}:{friend:{id:string;name:string};enabled:boolean}){
 const [state,setState]=useState<Reply|null>(null),[confirm,setConfirm]=useState(false);
 const {busy,error,run}=useExtendedRequest();
 function act(action:string){setState(null);void run(action,{id:friend.id},r=>{setState(action==="disable"?{ok:true,active:false,optedIn:false}:r);setConfirm(false)})}
 return <section aria-label="Long-term rivalry">
  <h4>Long-term rivalry</h4>
  <p>Keep pairwise results beyond 90 days until either of you stops sharing, removes the friendship, blocks the other player, or deletes their account. Only future official all-human rounds you both choose to save qualify. Group results compare your finishing positions, not outright wins.</p>
  {!enabled?<p>Long-term rivalries are paused.</p>:<>
   <button type="button" className="hq-secondary" disabled={busy} onClick={()=>act("status")}>Load long-term rivalry</button>
   {state&&!state.active&&<p role="status">{state.optedIn?"Waiting for your rival to agree.":"Both players must agree to keep long-term results."}</p>}
   {state&&!state.active&&!state.optedIn&&<button type="button" className="hq-primary" disabled={busy} onClick={()=>act("enable")}>Agree to long-term rivalry</button>}
   {state?.active&&state.stats&&<RivalryScore name={friend.name} stats={state.stats}/>}
  </>}
  {confirm?<><p>Delete the shared long-term record for both players? This cannot be undone.</p><button className="hq-secondary" type="button" disabled={busy} onClick={()=>act("disable")}>Confirm delete long-term record</button><button type="button" className="hq-secondary" onClick={()=>setConfirm(false)}>Cancel</button></>:<button type="button" className="hq-secondary" disabled={busy} onClick={()=>setConfirm(true)}>Stop long-term sharing</button>}
  {busy&&<p role="status">Updating…</p>}{error&&<p role="alert">{error}</p>}
 </section>
}
