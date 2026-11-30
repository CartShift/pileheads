import QrEntry from "../../../components/qr-entry";
import {routeMetadata} from "../../../lib/seo";
export const metadata=routeMetadata("/qr/creator");
export default function Page(){return <QrEntry kind="creator"/>;}
