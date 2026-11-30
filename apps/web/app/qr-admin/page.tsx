import {routeMetadata} from "../../lib/seo";
import AdminGate from "../../components/admin-gate";
import QrAdmin from "../../components/qr-admin";
export const metadata=routeMetadata("/qr-admin");
export default function Page(){return <AdminGate><QrAdmin/></AdminGate>}
