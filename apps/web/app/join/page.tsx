import QrEntry from "../../components/qr-entry";
import {routeMetadata} from "../../lib/seo";
export const metadata=routeMetadata("/join");
export default function Page(){return <QrEntry kind="community"/>;}
