import type { ReactNode } from "react";
import SceneMotion from "../components/scene-motion";
import "./scene-motion.css";

// No wrapper, keyed game state, router interception, or experimental Next flag.
// The root template observes actual committed routes, not navigation intent.
export default function RootTemplate({ children }: { children: ReactNode }) {
  return <>{children}<SceneMotion /></>;
}
