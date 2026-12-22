"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A decorative layer that knows whether it is on screen: it carries `data-onscreen` while any
 * part of it is within 100px of the viewport. CSS uses that to run a looping animation only
 * where someone can see it (the star twinkle). The attribute is written straight to the element,
 * so nothing re-renders as the page scrolls.
 */
export function OnScreen({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        node.toggleAttribute("data-onscreen", entry?.isIntersecting ?? false);
      },
      { rootMargin: "100px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.removeAttribute("data-onscreen");
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={className}>
      {children}
    </div>
  );
}
