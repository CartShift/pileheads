"use client";
import {useEffect,useState} from "react";
import Link from "./scene-link";
import {useExtendedRequest,type Reply} from "../lib/extended-rivalry-client";
import RivalryScore from "./rivalry-score";
export default function FriendshipRivalry({friend}:{friend:{id:string;name:string}}){
 const [state,setState]=useState<Reply|null>(null);
 const {busy,error,run}=useExtendedRequest();
 function load(){setState(null);void run("status",{id:friend.id},setState)}
 useEffect(()=>{load()},[friend.id]);
 return <section aria-label={"Rivalry with "+friend.name}>
  {state?.active&&state.stats?<><RivalryScore name={friend.name} stats={state.stats}/><Link className="hq-primary" href="/play#private-table">Challenge again</Link><p>{state.automatic?"Results are shared automatically. Remove the friend to delete the shared record.":"This connection still uses the previous sharing terms. Reconnect with a new friend code to start automatic sharing; previously agreed results stay visible."}</p></>:state?<p>Existing connection: reconnect with a new friend code to start sharing future results. Old games are not added automatically.</p>:null}
  <button type="button" className="hq-secondary" disabled={busy} onClick={load}>Refresh rivalry</button>
  {busy&&<p role="status">Loading rivalry…</p>}{error&&<p role="alert">{error}</p>}
 </section>;
}
