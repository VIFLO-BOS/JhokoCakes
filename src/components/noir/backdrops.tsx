import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { OnScreen } from "@/components/noir/on-screen";

/**
 * Decorative backdrops. All are hidden from assistive technology. Put them in a `relative` parent
 * that clips (`overflow-clip`), behind the content. The only one that moves by itself is a star
 * field with `twinkle`, and only while it is on screen.
 */

/** A small seeded random-number generator (mulberry32): the same seed always gives the same stars. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** No more than this many dots twinkle in one field, however large it is. */
const MAX_TWINKLING = 12;
const BEATS = ["a", "b", "c"] as const;

/** A thin four-point glint as one path: two crossing arms that taper to nothing. `reach` is the length of one arm. */
function glintPath(reach: number): string {
  const core = 0.6;
  return `M0 ${-reach}L${core} ${-core}L${reach} 0L${core} ${core}L0 ${reach}L${-core} ${core}L${-reach} 0L${-core} ${-core}Z`;
}

/**
 * Where glints may not sit unless a field says otherwise: the middle 60% of the width, below the
 * top 9% of the height. That is where a section's tag, heading, lead and button are, so glints
 * fall in the side margins and along the top edge, as they do in the template.
 */
const GLINT_CLEAR = [20, 9, 80, 100] as const;

/**
 * A place for one glint, in percent, outside the `clear` box; null if none was found (the box
 * covers nearly everything). One glint in four goes to the strip above the box when there is one.
 */
function placeGlint(next: () => number, clear: readonly [number, number, number, number]): { x: number; y: number } | null {
  const [left, top, right, bottom] = clear;
  const boxed = right > left && bottom > top;
  if (boxed && top >= 8 && next() < 0.25) return { x: left + next() * (right - left), y: 2.5 + next() * (top - 5.5) };
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const x = 4 + next() * 92;
    const y = 6 + next() * 88;
    // Three percent of headroom above the box: a glint's arms reach a few pixels past its centre.
    if (!boxed || x < left || x > right || y < top - 3 || y > bottom) return { x, y };
  }
  return null;
}

/**
 * A field of small dots that fills its parent. The positions come from `seed`, never from
 * Math.random, so the server and the browser draw identical markup. Give two fields different
 * seeds and wrap each in `Parallax` for depth.
 *
 * - `twinkle`: about one dot in four (twelve at most) fades out and back on a long cycle of its
 *   own. CSS only; paused while the field is off screen; still under reduced motion.
 * - `glints`: how many thin four-point glints to scatter among the dots. They do not move.
 * - `clear`: the box the glints keep out of, [left, top, right, bottom] in percent. The default
 *   keeps them off a centred header; pass the text's own box when it sits elsewhere, or
 *   [0, 0, 0, 0] to scatter them anywhere.
 *
 * Below 768px every second dot and glint is hidden and no more than ten dots remain: cheap
 * phones repaint the whole field as it drifts. Glints beside the `clear` box are hidden there
 * too, because a phone has no side margins for them.
 */
export function StarField({
  count = 50,
  seed = 7,
  twinkle = false,
  glints = 0,
  clear = GLINT_CLEAR,
  className,
}: {
  count?: number;
  seed?: number;
  twinkle?: boolean;
  glints?: number;
  /** The box no glint may sit in, as [left, top, right, bottom] in percent of the field: where the text is. */
  clear?: readonly [number, number, number, number];
  className?: string;
}) {
  const next = seeded(seed);
  let twinkling = 0;
  const stars = Array.from({ length: count }, (_, index) => {
    const x = (next() * 100).toFixed(2);
    const y = (next() * 100).toFixed(2);
    const radius = (0.5 + next() * 0.9).toFixed(2);
    const opacity = (0.25 + next() * 0.5).toFixed(2);
    // About one dot in six is warm.
    const warm = next() < 0.17;
    const blinks = twinkle && twinkling < MAX_TWINKLING && next() < 0.25;
    if (blinks) twinkling += 1;
    // Where in its cycle a twinkling dot starts, so neighbours are never in step.
    const offset = blinks ? (next() * 8).toFixed(1) : "0";
    const beat = BEATS[index % BEATS.length] ?? "a";
    return { index, x, y, radius, opacity, warm, blinks, offset, beat, narrow: index % 2 === 1 || index >= 20 ? "max-md:hidden" : undefined };
  });

  // Glints take their own sequence, so adding them never moves a dot.
  const nextGlint = seeded(seed * 31 + 17);
  const [clearLeft, clearTop, clearRight, clearBottom] = clear;
  const boxed = clearRight > clearLeft && clearBottom > clearTop;
  const marks = Array.from({ length: glints }, (_, index) => {
    const spot = placeGlint(nextGlint, clear);
    const reach = Number((5 + nextGlint() * 4).toFixed(1));
    const opacity = (0.35 + nextGlint() * 0.4).toFixed(2);
    // On a phone the text runs almost edge to edge, so the side margins are not clear there: only glints above or below the text stay.
    const besideText = boxed && spot !== null && spot.y >= clearTop && spot.y <= clearBottom;
    return spot === null ? null : { index, x: spot.x.toFixed(2), y: spot.y.toFixed(2), reach, opacity, narrow: besideText || index % 2 === 1 ? "max-md:hidden" : undefined };
  }).filter((mark) => mark !== null);

  const still = stars.filter((star) => !star.blinks);
  const lit = stars.filter((star) => star.blinks);
  const classes = cn("pointer-events-none absolute inset-0", className);

  const contents = (
    <>
      <svg focusable="false" width="100%" height="100%" className="absolute inset-0 size-full">
        {still.map((star) => (
          <circle key={star.index} cx={`${star.x}%`} cy={`${star.y}%`} r={star.radius} fill={star.warm ? "#edd07a" : "#f8f5f2"} opacity={star.opacity} className={star.narrow} />
        ))}
        {marks.map((mark) => (
          <svg key={mark.index} x={`${mark.x}%`} y={`${mark.y}%`} width="1" height="1" overflow="visible" className={mark.narrow}>
            <path d={glintPath(mark.reach)} fill="#edd07a" opacity={mark.opacity} />
          </svg>
        ))}
      </svg>
      {lit.map((star) => (
        <span
          key={star.index}
          data-beat={star.beat}
          className={cn("star-twinkle", star.narrow)}
          style={
            {
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${(Number(star.radius) * 2).toFixed(1)}px`,
              height: `${(Number(star.radius) * 2).toFixed(1)}px`,
              background: star.warm ? "#edd07a" : "#f8f5f2",
              animationDelay: `-${star.offset}s`,
              "--star-o": star.opacity,
            } as CSSProperties
          }
        />
      ))}
    </>
  );

  // Only a twinkling field needs to know whether it is on screen.
  return twinkle ? (
    <OnScreen className={classes}>{contents}</OnScreen>
  ) : (
    <div aria-hidden="true" className={classes}>
      {contents}
    </div>
  );
}

/**
 * The hero's orb: a disc of deep amber gold with three soft rings, mostly off the top-left corner,
 * fading away from its light. One per page. It positions itself (absolute); wrap it in `GlowEnter`
 * for its entrance. The three children are the rings, styled by `hero-orb`.
 */
export function HeroOrb({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("hero-orb overflow-hidden", className)}>
      <i />
      <i />
      <i />
    </div>
  );
}

/**
 * The single beam of light above the first product row; one per page. From 768px it is a warm
 * wash under a hard top edge (180px tall, at most 1000px wide, centred) whose sloping sides
 * dissolve into the dark; below that a full-width wash 250px tall.
 * It takes up its height in the flow at every width: pull the header up over it with a negative margin.
 */
export function Beam({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("beam grain relative", className)} />;
}
