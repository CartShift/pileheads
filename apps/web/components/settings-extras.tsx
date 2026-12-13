"use client";
import FeedbackSettings from "./feedback-settings";
import PlaytestInsights from "./playtest-insights";
import PerformanceDiagnostics from "./performance-diagnostics";
import type {useGameFeedback} from "../lib/use-game-feedback";
import type {usePlaytestInsights} from "../lib/use-playtest-insights";
export default function SettingsExtras({feedback,insights}:{feedback:ReturnType<typeof useGameFeedback>;insights:ReturnType<typeof usePlaytestInsights>}){
 return <><FeedbackSettings feedback={feedback}/><PlaytestInsights insights={insights}/><PerformanceDiagnostics/></>;
}
