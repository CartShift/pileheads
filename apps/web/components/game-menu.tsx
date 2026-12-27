"use client";

import {useEffect, useRef, type ReactNode} from "react";

/** Native disclosure stays usable before hydration. Enhance dismissal without
 * trapping focus or introducing ARIA menu semantics for ordinary links. */
export default function GameMenu({children}: {children: ReactNode}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const dismissOutside = (event: PointerEvent) => {
      if (menu.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    const dismissEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !menu.open ||
          !menu.contains(document.activeElement)) return;
      event.preventDefault();
      menu.open = false;
      menu.querySelector("summary")?.focus({preventScroll: true});
    };
    document.addEventListener("pointerdown", dismissOutside);
    menu.addEventListener("keydown", dismissEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      menu.removeEventListener("keydown", dismissEscape);
    };
  }, []);

  return <details ref={ref} className="game-room-menu"
    onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}
    onClick={event => {
      // Preserve modified clicks, including opening a destination in a new tab.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("a[href]")) event.currentTarget.open = false;
    }}>
    <summary className="game-room-icon" aria-label="Game menu" title="Game menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></summary>
    {children}
  </details>;
}
