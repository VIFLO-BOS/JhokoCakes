"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionStyle, type MotionValue } from "framer-motion";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent } from "react";
import { MediaImg } from "@/components/brand/media-image";
import { setHeroPaused, useHeroPaused } from "@/components/home/front/hero-paused";
import type { MediaImage } from "@/modules/catalog/types";

/**
 * The hero's carousel of product photographs: panels standing on a ring, seen from inside it, so
 * the middle one is small and flat and each one outward is larger and turned toward the viewer,
 * until the outermost are cut by the screen edges. On a phone the same ring shows its middle three.
 *
 * The ring turns one photograph every few seconds, without end. Previous and next buttons turn it
 * by hand, a pause button stops it (and the film behind the hero), and it can be dragged or swiped. It waits while the pointer is
 * over it, while keyboard focus is in its controls, while it is off screen or the tab is hidden,
 * and it does not turn by itself for visitors who ask for reduced motion (the buttons still work,
 * without the animation). A click on a photograph opens that product.
 *
 * The photographs are a mouse and touch convenience: the same products are in the menu, so the
 * ring itself is hidden from assistive technology and the keyboard. The buttons are real buttons.
 *
 * The geometry was fitted to the template's capture at 1440px (panel edges within 3px):
 * perspective 500, the ring's centre 170 behind the screen plane, radius 765, panels 348 x 496,
 * one every 30 degrees. Every length is multiplied by --u, which is 1px from 390px wide and
 * shrinks with the screen below that, so the arrangement stays the same on a small phone.
 */

const PERSPECTIVE = 500;
const PUSH = 170;
const RADIUS = 765;
const PANEL_W = 348;
const PANEL_H = 496;
const PANEL_RADIUS = 25;
/** Degrees between neighbouring panels. */
const STEP = 30;
/** Beyond this angle a panel is behind the screen edges (or behind the viewer) and is not drawn. */
const LIMIT = 125;
/** Fewest panels on the ring. The wrap from one end to the other happens out of sight only with ten or more. */
const MIN_PANELS = 10;

/** How long a photograph stays in the middle before the ring turns on. */
const INTERVAL_MS = 4500;
/** One turn of the ring. */
const SPIN = { type: "spring", duration: 0.8, bounce: 0.12 } as const;
/** Degrees per pixel dragged. */
const DRAG_RATE = 0.16;
/** Pixels a press must travel sideways before it counts as a drag and not a click. */
const DRAG_START = 6;

export type FanPhoto = { id: string; image: MediaImage; name: string; href: string };

const u = (value: number): string => `calc(var(--u) * ${value})`;

/** `value` brought into [-count / 2, count / 2): how many places a panel is from the middle. */
function wrap(value: number, count: number): number {
  const half = count / 2;
  return ((((value + half) % count) + count) % count) - half;
}

/** How far a panel's foot sinks into the page colour: barely in the middle, almost fully at the edges. */
function shadeFor(angle: number): number {
  const turn = Math.min(90, Math.abs(angle));
  if (turn <= 30) return 0.3 + (turn / 30) * 0.12;
  if (turn <= 60) return 0.42 + ((turn - 30) / 30) * 0.26;
  return 0.68 + ((turn - 60) / 30) * 0.26;
}

const roundButton =
  "grid size-11 shrink-0 place-items-center rounded-full border border-hair-16 bg-fg/5 text-fg-80 transition-colors duration-200 hover:border-gold-shade hover:text-fg [&_svg]:size-5";

export function HeroFan({ photos }: { photos: FanPhoto[] }) {
  const turn = useMotionValue(0);
  // The server cannot know the visitor's motion setting, so it is read only once the page is running:
  // read any earlier, the pause button is drawn one way by the server and another by the browser.
  const prefersReduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const reduce = ready && prefersReduced === true;
  const wrapRef = useRef<HTMLDivElement>(null);
  const inView = useInView(wrapRef, { amount: 0.2 });
  const target = useRef(0);
  const drag = useRef<{ pointer: number; startX: number; startTurn: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  /** The visitor's own choice, shared with the film behind; until they make one, reduced motion means paused. */
  const userPaused = useHeroPaused();
  /** Counts every move, so the timer starts its wait again after a turn by hand. */
  const [moves, setMoves] = useState(0);

  const paused = userPaused ?? reduce;
  const running = ready && !paused && !hovered && !focused && !dragging && inView && pageVisible;

  // The list repeats until the ring is full enough for its ends to meet out of sight.
  const ring = photos.length >= 3 ? Array.from({ length: Math.max(1, Math.ceil(MIN_PANELS / photos.length)) }, () => photos).flat() : [];

  const moveTo = useCallback(
    (next: number) => {
      target.current = next;
      if (reduce) turn.set(next);
      else animate(turn, next, SPIN);
      setMoves((count) => count + 1);
    },
    [reduce, turn],
  );

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === "visible");
    sync();
    setReady(true);
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => moveTo(target.current + 1), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [running, moves, moveTo]);

  if (ring.length === 0) return null;

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    suppressClick.current = false;
    drag.current = { pointer: event.pointerId, startX: event.clientX, startTurn: turn.get(), moved: false };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    if (!active.moved) {
      if (Math.abs(event.clientX - active.startX) < DRAG_START) return;
      // Now it is a drag: hold the pointer, stop any turn under way and measure from here.
      active.moved = true;
      active.startX = event.clientX;
      turn.stop();
      active.startTurn = turn.get();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    // Dragging right brings the panels on the left toward the middle.
    turn.set(active.startTurn - ((event.clientX - active.startX) * DRAG_RATE) / STEP);
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    drag.current = null;
    if (!active.moved) return;
    suppressClick.current = true;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // A short flick is enough to move on one photograph; otherwise settle on the nearest.
    const now = turn.get();
    const moved = now - active.startTurn;
    moveTo(moved > 0.15 ? Math.ceil(now) : moved < -0.15 ? Math.floor(now) : Math.round(now));
  }

  /** A drag ends with a click on whatever is under the pointer; it must not open a product. */
  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
  }

  return (
    <div ref={wrapRef} onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
      <div
        aria-hidden="true"
        data-hero-fan=""
        className="relative mx-auto w-full touch-pan-y select-none [--u:min(1px,calc(100vw/390))]"
        style={{ height: u(174), perspective: u(PERSPECTIVE), cursor: dragging ? "grabbing" : "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {/* The ring is set back from the screen; each panel works out its own place on it from the turn. */}
        <div className="absolute left-1/2 top-1/2 size-0 [transform-style:preserve-3d]" style={{ transform: `translateZ(${u(-PUSH)})` }}>
          {ring.map((photo, index) => (
            <Panel key={`${photo.id}-${index}`} photo={photo} index={index} count={ring.length} turn={turn} />
          ))}
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-3" onFocus={() => setFocused(true)} onBlur={onBlur}>
        <button type="button" className={roundButton} aria-label="Previous photograph" onClick={() => moveTo(target.current - 1)}>
          <ArrowLeft aria-hidden />
        </button>
        <button type="button" className={roundButton} aria-label={paused ? "Play the moving pictures" : "Pause the moving pictures"} aria-pressed={paused} onClick={() => setHeroPaused(!paused)}>
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
        </button>
        <button type="button" className={roundButton} aria-label="Next photograph" onClick={() => moveTo(target.current + 1)}>
          <ArrowRight aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Panel({ photo, index, count, turn }: { photo: FanPhoto; index: number; count: number; turn: MotionValue<number> }) {
  const angle = useTransform(turn, (value) => wrap(index - value, count) * STEP);
  // A panel to the right of the middle is reached by turning the other way about the vertical axis.
  const transform = useTransform(angle, (value) => `rotateY(${-value}deg) translateZ(${u(-RADIUS)})`);
  const visibility = useTransform(angle, (value) => (Math.abs(value) <= LIMIT ? "visible" : "hidden"));
  const shade = useTransform(angle, (value) => `linear-gradient(180deg, rgb(10 7 3 / 0) 48%, rgb(10 7 3 / ${shadeFor(value).toFixed(3)}) 100%)`);
  const start = Math.abs(wrap(index, count));

  return (
    <motion.div
      className="absolute overflow-hidden bg-noir-sunken [backface-visibility:hidden]"
      style={
        {
          left: u(-PANEL_W / 2),
          top: u(-PANEL_H / 2),
          width: u(PANEL_W),
          height: u(PANEL_H),
          borderRadius: u(PANEL_RADIUS),
          transform,
          visibility,
        } satisfies MotionStyle
      }
    >
      <Link href={photo.href} prefetch={false} tabIndex={-1} draggable={false} className="absolute inset-0 block">
        {/* Panels travel from the small middle to the large edges, so every one asks for the large size. */}
        <MediaImg image={photo.image} fill sizes="348px" priority={start <= 1} alt="" className="pointer-events-none" />
        <motion.span className="absolute inset-0" style={{ background: shade }} />
      </Link>
    </motion.div>
  );
}
