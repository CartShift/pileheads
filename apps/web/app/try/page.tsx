import QrEntry from "../../components/qr-entry";
import {routeMetadata} from "../../lib/seo";
export const metadata=routeMetadata("/try");
export default function Page(){return <QrEntry kind="packaging"/>;}
