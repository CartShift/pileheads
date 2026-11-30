import {routeMetadata} from "../../lib/seo";
import Link from "next/link";
import AdminGate from "../../components/admin-gate";
export const metadata=routeMetadata("/control-center");
const sections=[
 {title:"Marketing & growth",description:"Campaign studio, approved delivery, referral and acquisition intelligence, experiments, partnerships and playtest feedback. Uses your authorized Google account.",href:"/growth",label:"Open marketing dashboard"},
 {title:"Physical QR & owner operations",description:"Permanent print links, partner campaign attribution and aggregate owner-code batch status.",href:"/qr-admin",label:"Open QR workspace"},
 {title:"Commerce operations",description:"Preview-only sandbox orders and fictional stock. Not live revenue or inventory.",href:"/commerce-admin",label:"Open commerce sandbox"},
 {title:"Player safety",description:"Private operator review and expiry-only maintenance. No report contents are exposed here."},
 {title:"Release & runtime",description:"Use the existing hosting console, CI and database-owned settings. No privileged browser controls or fabricated live metrics."}
];
export default function ControlCenter(){return <AdminGate><main style={{maxWidth:960,margin:"40px auto",padding:"0 20px",fontFamily:"system-ui"}}><p>PILEHEADS / OPERATIONS</p><h1>Control Center</h1><p>Signed-in administrator workspace. Each connected tool also enforces its own server-side access checks.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:16}}>{sections.map(s=><section key={s.title} style={{padding:20,border:"1px solid currentColor",borderRadius:12}}><h2>{s.title}</h2><p>{s.description}</p>{s.href&&<Link href={s.href}>{s.label} →</Link>}</section>)}</div><p><Link href="/">Back to PILEHEADS</Link></p></main></AdminGate>}
