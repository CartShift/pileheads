// Active-table styling is route-local, with the original GE5 overrides after it.
import "../tabletop-layout.css";
import "../tabletop-skin.css";
import "../arena-experience.css";
import "../arena-ge5.css";
import "../arena-jungle.css";
import "../lobby-main-menu.css";
import "../table-composition.css";
import "../big-moments.css";
import "../table-feel.css";
import "../table-spectacle.css";
import GameTable from "../../components/game-table";
import MobileScenePreload from "../../components/mobile-scene-preload";
import SeoJsonLd from "../../components/seo-json-ld";
import {routeMetadata, gameSchema} from "../../lib/seo";
export const metadata=routeMetadata("/play");
export default function PlayPage(){return <><MobileScenePreload/><SeoJsonLd data={gameSchema}/><GameTable/></>;}
