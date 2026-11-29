import {routeMetadata} from "../../lib/seo";
import CommerceAdmin from "../../components/commerce-admin";
import AdminGate from "../../components/admin-gate";
import Link from "next/link";
export const metadata=routeMetadata("/commerce-admin");
export default function Page(){return process.env.VERCEL_ENV==="preview"?<CommerceAdmin/>:<AdminGate><main style={{maxWidth:960,margin:"40px auto",padding:"0 20px",fontFamily:"system-ui"}}><h1>Commerce operations</h1><p>Live commerce is not activated. Test orders and stock remain isolated in the protected preview sandbox.</p><Link href="/control-center">Back to Control Center</Link></main></AdminGate>;}
