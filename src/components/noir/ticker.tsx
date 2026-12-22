"use client";

import { Children, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A row that drifts sideways and never ends (the card row and the tile row on the home page).
 * One of the two things on the site allowed to loop.
 *
 * As served, and for anyone who asks for reduced motion, it is a plain list that scrolls sideways
 * by hand. When motion is allowed the script adds enough hidden copies to fill the row and moves
 * the track itself. It then:
 * - pauses while the pointer is over it (unless `pauseOnHover` is false), while keyboard focus
 *   is inside it, and while it is off screen;
 * - can be dragged with a mouse or a finger and scrolled with a sideways wheel or trackpad;
 * - keeps a focused item in view.
 *
 * Each child becomes a list item. The copies are hidden from assistive technology and taken out
 * of the tab order, but still answer to a click. Children are drawn more than once, so they must
 * not carry `id`s.
 *
 * `gap` is in pixels. Leave it out to use `--ticker-gap` from a class when the gap changes with
 * the screen width, for example `[--ticker-gap:34px] md:[--ticker-gap:84px]` (10px otherwise).
 */

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReduce(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** How quickly the drift eases to a stop and back (seconds), and how quickly a flick dies away. */
const EASE_TIME = 0.18;
const FLING_TIME = 0.4;
/** A press becomes a drag once it has moved this far; less than that is still a click. */
const DRAG_START = 5;

/**
 * The leading copy sits to the left of the first set, out of the flow, so nothing is measured
 * differently and it is out of sight while the row rests or drifts. It shows only when keyboard
 * focus moves one of the first items in from the row's start (clear of the faded end).
 */
const TRACK_STYLE: CSSProperties = { position: "relative" };
const LEAD_STYLE: CSSProperties = { position: "absolute", top: 0, right: "100%", width: "max-content", marginRight: "var(--ticker-gap, 10px)" };

export function Ticker({
  children,
  speed = 30,
  direction = "left",
  gap,
  pauseOnHover = true,
  fade = false,
  className,
  label,
}: {
  children: ReactNode;
  /** Pixels per second. */
  speed?: number;
  direction?: "left" | "right";
  gap?: number;
  pauseOnHover?: boolean;
  /** Fades both ends of the row out. */
  fade?: boolean;
  className?: string;
  /** Says what the row holds, for screen readers ("More from the menu"). */
  label: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLUListElement>(null);
  // The server and the first browser render both say "reduced", so the markup matches; the real answer follows at once.
  const reduced = useSyncExternalStore(
    subscribeToReduce,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => true,
  );
  const live = !reduced;
  const [copies, setCopies] = useState(1);
  const items = Children.toArray(children);

  // Copies are for the eye only: keep the keyboard out of them.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    for (const element of root.querySelectorAll<HTMLElement>("[data-ticker-copy] :is(a[href], button, input, select, textarea, summary, [tabindex])")) element.tabIndex = -1;
  });

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const first = firstRef.current;
    if (!live || !root || !track || !first) return;

    const sign = direction === "right" ? -1 : 1;
    /** Width of one set plus one gap: moving the track this far shows the same picture again. */
    let pitch = 0;
    /** How far the track sits to the left, always within one pitch. */
    let position = 0;
    /** 1 while drifting, eased to 0 while paused. */
    let factor = 1;
    let fling = 0;
    let hovered = false;
    let focused = false;
    let onScreen = false;
    let frameId = 0;
    let lastTime = 0;

    let pointer = -1;
    let dragging = false;
    let startX = 0;
    let lastX = 0;
    let lastMove = 0;
    let velocity = 0;
    let swallowClick = false;

    const draw = () => {
      // The position stays within one pitch, except while keyboard focus holds one of the first items clear of the row's start: then the track sits to the right of its resting place and the leading copy fills the space.
      if (pitch > 0 && !(focused && position < 0 && position >= -pitch)) position = ((position % pitch) + pitch) % pitch;
      track.style.transform = `translate3d(${(-position).toFixed(2)}px,0,0)`;
    };

    const measure = () => {
      const columnGap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      pitch = first.getBoundingClientRect().width + columnGap;
      if (pitch > 0) setCopies(Math.max(1, Math.ceil(root.clientWidth / pitch)));
      draw();
    };

    const frame = (now: number) => {
      frameId = 0;
      const elapsed = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const resting = hovered || focused || dragging;
      factor += ((resting ? 0 : 1) - factor) * (1 - Math.exp(-elapsed / EASE_TIME));
      fling *= Math.exp(-elapsed / FLING_TIME);
      if (Math.abs(fling) < 2) fling = 0;
      if (!dragging) {
        position += (sign * speed * factor + fling) * elapsed;
        draw();
      }
      // Nothing left to do: stop asking for frames until something changes.
      if (!onScreen || (resting && factor < 0.01 && fling === 0)) return;
      frameId = requestAnimationFrame(frame);
    };
    const run = () => {
      if (frameId || !onScreen) return;
      lastTime = performance.now();
      frameId = requestAnimationFrame(frame);
    };

    const resize = new ResizeObserver(measure);
    resize.observe(root);
    resize.observe(first);
    const visibility = new IntersectionObserver(
      (entries) => {
        onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
        run();
      },
      { rootMargin: "50px" },
    );
    visibility.observe(root);

    const onEnter = (event: PointerEvent) => {
      if (!pauseOnHover || event.pointerType !== "mouse") return;
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
      run();
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      // Only keyboard focus pauses the row: a mouse click on a card must not freeze it.
      if (!(target instanceof HTMLElement) || !target.matches(":focus-visible")) return;
      focused = true;
      const frameBox = root.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      // With faded ends the focused item must stop clear of the fade (14% of the row at each end, as in the stylesheet), or it and its focus ring are dimmed.
      const margin = 16 + (fade ? frameBox.width * 0.14 : 0);
      // One of the first items may need the track moved to the right of its resting place (a position below zero): the leading copy stands in on its left, for up to one pitch.
      if (box.left < frameBox.left + margin) position = Math.max(-pitch, position - (frameBox.left + margin - box.left));
      else if (box.right > frameBox.right - margin) position += box.right - (frameBox.right - margin);
      draw();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      focused = false;
      run();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pointer = event.pointerId;
      startX = lastX = event.clientX;
      lastMove = event.timeStamp;
      velocity = 0;
      swallowClick = false;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      if (!dragging) {
        if (Math.abs(event.clientX - startX) < DRAG_START) return;
        dragging = true;
        fling = 0;
        root.setPointerCapture(pointer);
        root.setAttribute("data-dragging", "");
      }
      const moved = event.clientX - lastX;
      const seconds = Math.max(0.001, (event.timeStamp - lastMove) / 1000);
      velocity = 0.7 * (-moved / seconds) + 0.3 * velocity;
      lastX = event.clientX;
      lastMove = event.timeStamp;
      position -= moved;
      draw();
    };
    const endDrag = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = -1;
      if (!dragging) return;
      dragging = false;
      root.removeAttribute("data-dragging");
      // A flick carries on for a moment; a cancelled touch (the page took over to scroll) does not.
      const stale = event.timeStamp - lastMove > 80;
      fling = event.type === "pointerup" && !stale ? Math.max(-2400, Math.min(2400, velocity)) : 0;
      swallowClick = event.type === "pointerup";
      run();
    };
    // The click that ends a drag must not follow the link under the pointer.
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    // The browser's own drag of a link or picture would steal the gesture.
    const onDragStart = (event: DragEvent) => event.preventDefault();

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      // Sideways wheel or trackpad, or Shift with an upright wheel. Anything mostly vertical belongs to the page.
      const sideways = event.shiftKey && event.deltaX === 0 ? event.deltaY : Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0;
      if (sideways === 0) return;
      event.preventDefault();
      position += sideways * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? root.clientWidth : 1);
      draw();
    };

    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", endDrag);
    root.addEventListener("pointercancel", endDrag);
    root.addEventListener("click", onClick, true);
    root.addEventListener("dragstart", onDragStart);
    root.addEventListener("wheel", onWheel, { passive: false });
    // Any sideways scroll done by hand before the row went live is undone; the first measurement comes from the ResizeObserver.
    root.scrollLeft = 0;

    return () => {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      visibility.disconnect();
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", endDrag);
      root.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("click", onClick, true);
      root.removeEventListener("dragstart", onDragStart);
      root.removeEventListener("wheel", onWheel);
      root.removeAttribute("data-dragging");
      track.style.transform = "";
    };
  }, [live, speed, direction, pauseOnHover, fade]);

  const style = gap === undefined ? undefined : ({ "--ticker-gap": `${gap}px` } as CSSProperties);

  return (
    <div ref={rootRef} role="group" aria-label={label} className={cn("ticker", className)} data-live={live ? "" : undefined} data-fade={fade ? "" : undefined} style={style}>
      <div ref={trackRef} className="ticker-track" style={TRACK_STYLE}>
        {live ? (
          <ul aria-hidden="true" data-ticker-copy="" className="ticker-set" style={LEAD_STYLE}>
            {items.map((child, index) => (
              <li key={index}>{child}</li>
            ))}
          </ul>
        ) : null}
        <ul ref={firstRef} role="list" className="ticker-set">
          {items.map((child, index) => (
            <li key={index}>{child}</li>
          ))}
        </ul>
        {live
          ? Array.from({ length: copies }, (_, copy) => (
              <ul key={copy} aria-hidden="true" data-ticker-copy="" className="ticker-set">
                {items.map((child, index) => (
                  <li key={index}>{child}</li>
                ))}
              </ul>
            ))
          : null}
      </div>
    </div>
  );
}
