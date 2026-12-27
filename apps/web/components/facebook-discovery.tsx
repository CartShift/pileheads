"use client";
import {useEffect,useState} from "react";
type Status={available:boolean;connected?:boolean;discovered?:boolean;names?:string[]};
export default function FacebookDiscovery(){
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){try{const r=await fetch("/api/account/facebook",{cache:"no-store",credentials:"same-origin"});setStatus(await r.json())}catch{setStatus(null)}}
 useEffect(()=>{void load();const result=new URLSearchParams(window.location.search).get("facebook");if(result==="failed")setError("Facebook connection was not completed. You can try again.")},[]);
 async function action(action:"connect"|"unlink"){
  if(busy)return;setBusy(true);setError("");try{const r=await fetch("/api/account/facebook",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const result=await r.json();if(!r.ok)throw Error();if(action==="connect"){const url=new URL(result.url);if(url.origin!=="https://www.facebook.com"||!/^\/v\d{1,2}\.0\/dialog\/oauth$/.test(url.pathname))throw Error();window.location.assign(url.href)}else{await load()}}catch{setError("Could not complete the Facebook action. Try again.")}finally{setBusy(false)}
 }
 if(!status?.available)return null;
 return <div className="crew-invite"><h4>Find your Facebook crew</h4><p>Connect voluntarily to discover Facebook friends who also opted in on PILEHEADS. This won't add friends or share scores automatically.</p><button className="hq-secondary" type="button" disabled={busy} onClick={()=>void action("connect")}>{status.connected?"Refresh Facebook friends":"Connect Facebook"}</button>{status.connected&&<button className="hq-secondary" type="button" disabled={busy} onClick={()=>void action("unlink")}>Disconnect Facebook</button>}{status.discovered&&<><p>{status.names?.length?"People you may know on PILEHEADS:":"No matching opt-in friends found."}</p>{!!status.names?.length&&<ul>{status.names.map((name,i)=><li key={i}>{name}</li>)}</ul>}{!!status.names?.length&&<p>Send them a private friend invite using Add friend above. They must accept before scores are shared.</p>}</>}{error&&<p role="alert">{error}</p>}</div>
}
