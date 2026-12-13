// Active-table styling is route-local, with the original GE5 overrides after it.
import "../tabletop-layout.css";
import "../tabletop-skin.css";
import "../arena-experience.css";
import "../arena-ge5.css";
import GameTable from "../../components/game-table";
import SeoJsonLd from "../../components/seo-json-ld";
import {routeMetadata, gameSchema} from "../../lib/seo";
export const metadata=routeMetadata("/play");
export default function PlayPage(){return <><SeoJsonLd data={gameSchema}/><GameTable/></>;}
