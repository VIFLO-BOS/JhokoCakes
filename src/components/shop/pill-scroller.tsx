"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A sideways-scrolling list that brings the current item (`aria-current="page"`) into view,
 * so on a narrow screen the active category pill is visible rather than scrolled off the edge.
 * Only the list scrolls; the page does not move.
 */
export function PillScroller({ activeKey, className, children }: { activeKey: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = ref.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active) return;
    const listBox = list.getBoundingClientRect();
    const itemBox = active.getBoundingClientRect();
    const padding = Number.parseFloat(getComputedStyle(list).paddingLeft) || 0;
    if (itemBox.left < listBox.left + padding || itemBox.right > listBox.right - padding) {
      list.scrollLeft += itemBox.left - listBox.left - padding;
    }
  }, [activeKey]);

  return (
    <ul ref={ref} className={className}>
      {children}
    </ul>
  );
}
