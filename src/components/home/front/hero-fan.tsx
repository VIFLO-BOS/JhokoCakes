"use client";

import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { MediaImg } from "@/components/brand/media-image";
import type { MediaImage } from "@/modules/catalog/types";

/**
 * The hero's fan of photographs: panels standing on a ring, seen from inside it, so the middle
 * one is small and flat and each one outward is larger and turned toward the viewer, until the
 * outermost are cut by the screen edges. On a phone the same ring shows its middle three.
 *
 * It is decoration: hidden from assistive technology and unreachable by keyboard. It can be
 * dragged sideways to turn it a little, and eases back when let go.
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

/** Degrees per pixel dragged, and how far the ring may turn: one panel's step either way. */
const DRAG_RATE = 0.12;
const MAX_TURN = 30;

/** The seven panels in view, and one more each side that comes into view when the ring is turned. */
const ANGLES = [-120, -90, -60, -30, 0, 30, 60, 90, 120] as const;

type Photo = { id: string; image: MediaImage };

/** How light a photograph is overall, 0 to 255, from its stored dominant colour. Unknown counts as mid grey. */
function lightness(photo: Photo): number {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(photo.image.dominantColour ?? "");
  if (!match) return 128;
  const [red, green, blue] = [match[1], match[2], match[3]].map((part) => parseInt(part ?? "80", 16));
  return 0.2126 * (red ?? 128) + 0.7152 * (green ?? 128) + 0.0722 * (blue ?? 128);
}

/**
 * Which photograph stands at each of the nine angles. Photographs arrive in rank order (the
 * first best seller first). The two whole large panels, 60 degrees either side, take the first
 * two. Of the next five, the two darkest go on the outermost panels, which are the largest
 * thing on the screen and would glare beside the heading if they were pale; the other three
 * take the middle. The pair beyond the edges repeats two of the middle ones, as the template
 * repeats a photograph out there. With fewer than seven photographs they simply take turns.
 */
function arrange(photos: Photo[]): (Photo | undefined)[] {
  if (photos.length < 7) return ANGLES.map((_, index) => photos[index % photos.length]);
  const [first, second, ...rest] = photos.slice(0, 7);
  const darkestFirst = rest.map((photo, rank) => ({ photo, rank, light: lightness(photo) })).sort((a, b) => a.light - b.light || a.rank - b.rank);
  const outer = [darkestFirst[0]?.photo, darkestFirst[1]?.photo];
  const [middle, left, right] = rest.filter((photo) => !outer.includes(photo));
  //      -120    -90       -60    -30   0       30     60      90        120
  return [right, outer[0], first, left, middle, right, second, outer[1], left];
}

/** How far each panel's foot sinks into the page colour: barely in the middle, almost fully at the edges. */
function shadeFor(angle: number): number {
  const turn = Math.abs(angle);
  return turn >= 90 ? 0.94 : turn === 60 ? 0.68 : turn === 30 ? 0.42 : 0.3;
}

/** The width a panel is drawn at, so a small middle panel does not download a large file. */
function sizesFor(angle: number): string {
  const turn = Math.abs(angle);
  return turn >= 90 ? "348px" : turn === 60 ? "200px" : "140px";
}

const u = (value: number): string => `calc(var(--u) * ${value})`;

export function HeroFan({ photos }: { photos: Photo[] }) {
  const turn = useMotionValue(0);
  const reduce = useReducedMotion();
  const drag = useRef<{ pointer: number; startX: number; startTurn: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  if (photos.length < 3) return null;

  const placed = arrange(photos);
  const panels = ANGLES.map((angle, index) => ({ angle, photo: placed[index] }));

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    turn.stop();
    drag.current = { pointer: event.pointerId, startX: event.clientX, startTurn: turn.get() };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    // Dragging right brings the panels on the left toward the middle.
    const wanted = active.startTurn - (event.clientX - active.startX) * DRAG_RATE;
    turn.set(Math.max(-MAX_TURN, Math.min(MAX_TURN, wanted)));
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // A gentle spring home. With reduced motion it simply returns.
    if (reduce) turn.set(0);
    else animate(turn, 0, { type: "spring", stiffness: 60, damping: 20 });
  }

  return (
    <div
      aria-hidden="true"
      data-hero-fan=""
      className="relative mx-auto w-full touch-pan-y select-none [--u:min(1px,calc(100vw/390))]"
      style={{ height: u(174), perspective: u(PERSPECTIVE), cursor: dragging ? "grabbing" : "grab" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      {/* Two nested elements: the outer one sets the ring back from the screen, the inner one turns it about its own centre. */}
      <div className="absolute left-1/2 top-1/2 size-0 [transform-style:preserve-3d]" style={{ transform: `translateZ(${u(-PUSH)})` }}>
        <motion.div className="absolute left-0 top-0 size-0 [transform-style:preserve-3d]" style={{ rotateY: turn }}>
          {panels.map(({ angle, photo }) =>
            photo ? (
              <div
                key={angle}
                className="absolute overflow-hidden bg-noir-sunken [backface-visibility:hidden]"
                style={
                  {
                    left: u(-PANEL_W / 2),
                    top: u(-PANEL_H / 2),
                    width: u(PANEL_W),
                    height: u(PANEL_H),
                    borderRadius: u(PANEL_RADIUS),
                    // A panel to the right of the middle is reached by turning the other way about the vertical axis.
                    transform: `rotateY(${-angle}deg) translateZ(${u(-RADIUS)})`,
                  } satisfies CSSProperties
                }
              >
                <MediaImg image={photo.image} fill sizes={sizesFor(angle)} priority={Math.abs(angle) <= 30} alt="" className="pointer-events-none" />
                <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgb(10 7 3 / 0) 48%, rgb(10 7 3 / ${shadeFor(angle)}) 100%)` }} />
              </div>
            ) : null,
          )}
        </motion.div>
      </div>
    </div>
  );
}
