import {routeMetadata} from "../../lib/seo";
import Link from "next/link";
export const metadata=routeMetadata("/control-center");
const sections=[
 {title:"Growth & feedback",description:"Consented playtest observations, session funnel and waitlist. Existing operator authorization required.",href:"/growth",label:"Open growth dashboard"},
 {title:"Commerce operations",description:"Preview-only sandbox orders and fictional stock. Not live revenue or inventory.",href:"/commerce-admin",label:"Open commerce sandbox"},
 {title:"Player safety",description:"Private operator review and expiry-only maintenance. No report contents are exposed here."},
 {title:"Release & runtime",description:"Use the existing hosting console, CI and database-owned settings. No privileged browser controls or fabricated live metrics."}
];
export default function ControlCenter(){return <main style={{maxWidth:960,margin:"40px auto",padding:"0 20px",fontFamily:"system-ui"}}><p>PILEHEADS / OPERATIONS</p><h1>Control Center</h1><p>Operator navigation only. This page contains no private data and grants no permissions. Each connected tool retains its own access checks.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:16}}>{sections.map(s=><section key={s.title} style={{padding:20,border:"1px solid currentColor",borderRadius:12}}><h2>{s.title}</h2><p>{s.description}</p>{s.href&&<Link href={s.href}>{s.label} →</Link>}</section>)}</div><p><Link href="/">Back to PILEHEADS</Link></p></main>}
