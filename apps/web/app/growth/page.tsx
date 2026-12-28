"use client";
import {useState} from "react";
import AdminGate from "../../components/admin-gate";
import Link from "next/link";
import MarketingControl from "../../components/marketing-control";

type Round={started:number;completed:number;notObservedCompleted:number;observedCompletionFraction:number|null};
type Rating={answered:number;unanswered:number;mean:number|null;distribution:number[]};
type Summary={reports:{received:number;included:number;excludedTruncated:number};rounds:{local:Round;online:Round;all:Round};feedback:{fun:Rating;clarity:Rating;wouldReplay:{yes:number;no:number;unsure:number;unanswered:number;statedYesFraction:number|null}};limitations:string[]};
type FunnelMetrics={sessions:number;homeSessions:number;homeToPlay:number;opened:number;started:number;completed:number;rematch:number;inviteCopied:number;roomJoined:number;resultShared:number;inviteEntrySessions:number;inviteEntryJoined:number;startFraction:number|null;completionFraction:number|null;rematchFraction:number|null};
type FunnelSummary={all:FunnelMetrics;sources:Record<string,FunnelMetrics>;campaigns:Record<string,FunnelMetrics>;searchOrigin?:FunnelMetrics};
type AggregateSettings={available:boolean;approved:boolean;ready:boolean};
type TableTotals=Record<"tables_opened"|"seats_opened"|"seats_joined"|"rounds_human"|"rounds_mixed"|"rounds_solo"|"seat_rounds_human"|"seat_rounds_ai"|"matches_finished"|"rematches"|"covers"|"returns"|"leaves",number>;
type Dashboard={tables?:TableTotals;windowDays:number;all:Summary;sources:Record<string,Summary>;waitlist:{confirmed:number;pending:number;sourcesLast30Days?:Record<string,number>;channelsLast30Days?:Record<string,number>};waitlistQuota?:{used:number;limit:number;warning:boolean};funnel:FunnelSummary|null;aggregate:Record<string,number>|null;aggregateSettings?:AggregateSettings;aggregateByChannel?:Record<string,Record<string,number>>};
const pct=(n:number|null)=>n===null?"—":Math.round(n*100)+"%";
const decimal=(n:number|null)=>n===null?"—":n.toFixed(1);
const channelLabel=(channel:string)=>channel==="itch"?"itch.io":channel;
export default function Page(){return <AdminGate><GrowthDashboard/></AdminGate>}
function GrowthDashboard(){
  const [data,setData]=useState<Dashboard|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function load(e:React.FormEvent){
    e.preventDefault();if(busy)return;
    setBusy(true);setMessage("");setData(null);
    try{
      const response=await fetch("/api/growth?summary=1",{credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error("unavailable");
      const result=await response.json();if(!result.ok)throw Error("unavailable");
      setData(result);
    }catch{setMessage("Dashboard unavailable or access denied.");}
    finally{setBusy(false);}
  }
  async function setApproval(approved:boolean){
    if(busy)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/growth",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"aggregate_set_approval",approved}),signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error("unavailable");
      const result=await response.json();if(!result.ok)throw Error("unavailable");
      setData(current=>current?{...current,aggregateSettings:result.aggregateSettings}:current);
      setMessage(approved?"Aggregate measurement enabled.":"Aggregate measurement disabled.");
    }catch{setMessage("Could not change measurement approval. Reload the report to verify the current state.");}
    finally{setBusy(false);}
  }
  return <main style={{maxWidth:960,margin:"40px auto",padding:"0 20px",fontFamily:"system-ui"}}>
    <Link href="/control-center">← Control Center</Link><h1>PILEHEADS Growth</h1><p>Operator view · voluntary observations · not unique players</p>
    <form onSubmit={load} style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
      <button type="submit" disabled={busy}>Load report</button>
      {data&&<button type="button" onClick={()=>setData(null)}>Clear report</button>}
    </form><p role="status">{message}</p>
    <MarketingControl/>
    {data&&<>
      <h2>Last {data.windowDays} days</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12}}>
        {[
          ["Reports included",data.all.reports.included],["Observed starts",data.all.rounds.all.started],
          ["Observed completions",data.all.rounds.all.completed],["Completion fraction",pct(data.all.rounds.all.observedCompletionFraction)],
          ["Fun / 5",decimal(data.all.feedback.fun.mean)],["Clarity / 5",decimal(data.all.feedback.clarity.mean)],
          ["Would replay",pct(data.all.feedback.wouldReplay.statedYesFraction)],["Confirmed deck emails",data.waitlist.confirmed]
        ].map(([label,value])=><section key={String(label)} style={{border:"1px solid currentColor",borderRadius:8,padding:12}}><small>{label}</small><div style={{fontSize:28,fontWeight:700}}>{value}</div></section>)}
      </div>
      {data.tables&&<QuickPlayTables t={data.tables}/>}
      <h2>Privacy-first aggregate counts</h2>
      {data.aggregateSettings&&<section style={{border:"1px solid currentColor",borderRadius:8,padding:12,marginBottom:12}}><p>Measurement: <strong>{data.aggregateSettings.approved&&data.aggregateSettings.ready?"Enabled":data.aggregateSettings.available?"Disabled":"Configuration unavailable"}</strong></p><p>Database schema: {data.aggregateSettings.ready?"Ready":"Not ready"}. Browser privacy choices remain in effect; GA is never initialized on /play.</p><button type="button" disabled={busy||!data.aggregateSettings.available||(!data.aggregateSettings.approved&&!data.aggregateSettings.ready)} onClick={()=>setApproval(!data.aggregateSettings!.approved)}>{data.aggregateSettings.approved?"Disable measurement":"Enable measurement"}</button></section>}
      {data.aggregate?<><p>Unlinked event totals over 30 UTC days, not unique visitors or conversion rates. Includes only observed requests; blocking, offline play and automated traffic affect counts.</p>{Object.entries(data.aggregate).map(([metric,hits])=><p key={metric}>{metric.replaceAll("_"," ")}: <strong>{hits}</strong></p>)}{data.aggregateByChannel&&<><h3>By arrival channel</h3>{Object.entries(data.aggregateByChannel).map(([metric,channels])=><p key={metric}>{metric.replaceAll("_"," ")}: {Object.entries(channels).filter(([,hits])=>hits>0).map(([channel,hits])=>channelLabel(channel)+" "+hits).join(" · ")||"no channel counts yet"}</p>)}</>}</>:<p>Aggregate measurement is not configured.</p>}
      <h3>Deck update requests (not subscriptions)</h3>
      {data.waitlistQuota&&<p role="status">Mail slots reserved today: {data.waitlistQuota.used}/{data.waitlistQuota.limit}{data.waitlistQuota.warning?" · Approaching limit":""}</p>}
      {data.waitlist.sourcesLast30Days&&<p>By placement: {Object.entries(data.waitlist.sourcesLast30Days).map(([label,n])=>label+" "+n).join(" · ")||"none"}</p>}
      {data.waitlist.channelsLast30Days&&<p>By arrival: {Object.entries(data.waitlist.channelsLast30Days).map(([label,n])=>channelLabel(label)+" "+n).join(" · ")||"none"}</p>}
      <p>These are request counts, including duplicates. Confirmed and pending are separate current totals; they cannot be joined back to acquisition channels. GA4 is not a gameplay funnel. Explicit game exits and page exits are distinct and not unique players.</p>
      <h2>Opted-in session funnel</h2>
      {data.funnel?<><p>Temporary browser sessions with explicit consent, not unique people or total site traffic.</p><div style={{display:"grid",gap:10}}>{([["Opted-in sessions","sessions"],["Opened play","opened"],["Started a round","started"],["Observed completion","completed"],["Started requested rematch","rematch"]] as const).map(([label,key])=><div key={key}><div style={{display:"flex",justifyContent:"space-between"}}><span>{label}</span><strong>{data.funnel!.all[key]}</strong></div><div style={{background:"#d9dedb",height:10,borderRadius:4}}><div style={{background:"#087f80",height:10,borderRadius:4,width:(data.funnel!.all.sessions?100*data.funnel!.all[key]/data.funnel!.all.sessions:0)+"%"}}/></div></div>)}</div><p>Start / opened: {pct(data.funnel.all.startFraction)} · Completion / started: {pct(data.funnel.all.completionFraction)} · Requested rematch started / completed: {pct(data.funnel.all.rematchFraction)}</p><p>Home consent sessions reaching play: {data.funnel.all.homeToPlay} / {data.funnel.all.homeSessions}. Invite-entry sessions joining a room: {data.funnel.all.inviteEntryJoined} / {data.funnel.all.inviteEntrySessions}. Invite copied/shared: {data.funnel.all.inviteCopied}; room joined: {data.funnel.all.roomJoined}; result shared/copied: {data.funnel.all.resultShared}.</p>{(["sources","campaigns"] as const).map(group=><section key={group}><h3>Session {group}</h3><div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Category</th><th>Sessions</th><th>Starts</th><th>Completed</th><th>Replay</th></tr></thead><tbody>{Object.entries(data.funnel![group]).map(([key,m])=><tr key={key}><td>{key}</td><td>{m.sessions}</td><td>{m.started}</td><td>{m.completed}</td><td>{m.rematch}</td></tr>)}</tbody></table></div></section>)}</>:<p>Session measurement is not configured.</p>}
      {data.funnel?.searchOrigin&&<section><h2>Likely search-origin sessions</h2><p>Opted-in sessions with a recognized search-engine referrer and no known campaign or ad markers. Not a verified organic click, unique person, or total visitor count. Old and unclassified sessions are excluded.</p><p>Sessions: <strong>{data.funnel.searchOrigin.sessions}</strong> · Opened play: {data.funnel.searchOrigin.opened} · Started: {data.funnel.searchOrigin.started} · Completed: {data.funnel.searchOrigin.completed}</p><p>Start / opened: {pct(data.funnel.searchOrigin.startFraction)} · Completion / started: {pct(data.funnel.searchOrigin.completionFraction)}</p></section>}
      <h2>Observation modes</h2>
      {(["local","online"] as const).map(mode=><p key={mode}>{mode}: {data.all.rounds[mode].completed} / {data.all.rounds[mode].started} observed rounds completed ({pct(data.all.rounds[mode].observedCompletionFraction)})</p>)}
      <h2>Reported campaign source</h2>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Source</th><th>Reports</th><th>Starts</th><th>Completions</th></tr></thead><tbody>
      {Object.entries(data.sources).map(([source,s])=><tr key={source}><td>{source}</td><td>{s.reports.included}</td><td>{s.rounds.all.started}</td><td>{s.rounds.all.completed}</td></tr>)}</tbody></table></div>
      <h2>Interpretation</h2><p>Excluded truncated reports: {data.all.reports.excludedTruncated}. Fun responses: {data.all.feedback.fun.answered}; clarity responses: {data.all.feedback.clarity.answered}. Pending confirmations: {data.waitlist.pending}. Waitlist counts are current totals, not restricted to the report window.</p>
      <ul>{data.all.limitations.map(note=><li key={note}>{note}</li>)}</ul>
      <p>Report campaign source describes voluntarily submitted observations. The separate session funnel covers consented sessions only; no total traffic, unique people, linked invite conversions or cross-day retention are available.</p>
    </>}
  </main>;
}

const share=(n:number,of:number)=>of?Math.round(n/of*100)+"%":"—";
function QuickPlayTables({t}:{t:TableTotals}){
  const rounds=t.rounds_human+t.rounds_mixed+t.rounds_solo,seats=t.seat_rounds_human+t.seat_rounds_ai,taken=t.seats_opened+t.seats_joined;
  const kinds=[["People only",t.rounds_human,"#0d6b5f"],["People and AI",t.rounds_mixed,"#b26a00"],["One person with AI",t.rounds_solo,"#6b4a8a"]] as const;
  return <section aria-labelledby="tables-title"><h2 id="tables-title">Quick Play tables</h2>
    <p>Counted by the server over 30 UTC days. Seats and rounds, not unique people. AI seats are never counted as people.</p>
    <h3>Finished rounds, by who was at the table</h3>
    <div style={{display:"grid",gap:10}}>{kinds.map(([label,n,color])=><div key={label}>
      <div style={{display:"flex",justifyContent:"space-between"}}><span>{label}</span><strong>{n} · {share(n,rounds)}</strong></div>
      <div style={{height:10,borderRadius:5,background:"#8883"}}><div style={{height:10,borderRadius:5,background:color,width:rounds?n/rounds*100+"%":0}}/></div></div>)}</div>
    <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",marginTop:16}}><tbody>
      <tr><th scope="row">Seats taken by people</th><td>{taken}</td><td>{share(t.seats_joined,taken)} joined a table that already had someone</td></tr>
      <tr><th scope="row">Seats in finished rounds: people</th><td>{t.seat_rounds_human}</td><td>{share(t.seat_rounds_human,seats)} of seats</td></tr>
      <tr><th scope="row">Seats in finished rounds: AI</th><td>{t.seat_rounds_ai}</td><td>{share(t.seat_rounds_ai,seats)} of seats</td></tr>
      <tr><th scope="row">Matches finished</th><td>{t.matches_finished}</td><td>{t.rematches} rematches</td></tr>
      <tr><th scope="row">Seats left</th><td>{t.leaves}</td><td>AI covered {t.covers} absences, {t.returns} came back</td></tr>
    </tbody></table></div>
  </section>;
}
