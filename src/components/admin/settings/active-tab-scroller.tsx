"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Keeps the selected tab visible in tab rows that scroll sideways on narrow screens: on a phone the
 * "Notifications" tab would otherwise sit off-screen after it was chosen. Only the tab rows scroll;
 * the page itself never moves.
 */
export function ActiveTabScroller({ active, children, className }: { active: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    for (const nav of root.querySelectorAll<HTMLElement>("nav")) {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current || nav.scrollWidth <= nav.clientWidth) continue;
      const navBox = nav.getBoundingClientRect();
      const tabBox = current.getBoundingClientRect();
      nav.scrollLeft += tabBox.left - navBox.left - (navBox.width - tabBox.width) / 2;
    }
  }, [active]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
