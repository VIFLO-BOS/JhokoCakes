"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { MediaImage, ProductType } from "@/modules/catalog/types";
import { CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";

/**
 * The product page gallery: one raised frame with a 12px mat, holding the large photograph and
 * its thumbnails. The large area is a native scroll-snap strip, so touch users swipe between
 * photos; pointer users get arrows; the keyboard moves with the arrow keys once the strip has
 * focus; and the thumbnails work for everyone.
 */

/** The photograph is half the content width from 810px (at most 604px at full width) and the screen less its gutters and mat below that. */
const MAIN_SIZES = "(min-width: 1440px) 604px, (min-width: 810px) 46vw, 92vw";

/** Shared by the frame with photographs and the one without: the home page's card, with the mat. */
const FRAME = "card-noir flex min-w-0 flex-col gap-3 p-3";
/** 4:3: tall enough to show a cake properly, and it trims only a sliver from the shop's 3:2 photographs. */
const STAGE = "relative isolate aspect-[4/3] overflow-hidden rounded-lg bg-noir-sunken";

export function ProductGallery({ images, name, type }: { images: MediaImage[]; name: string; type: ProductType }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = images.length;

  const onScroll = useCallback(() => {
    const element = scroller.current;
    if (!element || element.clientWidth === 0) return;
    setActive(Math.max(0, Math.min(count - 1, Math.round(element.scrollLeft / element.clientWidth))));
  }, [count]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [onScroll]);

  const go = (index: number) => {
    const element = scroller.current;
    if (!element) return;
    const next = Math.max(0, Math.min(count - 1, index));
    element.scrollTo({ left: next * element.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  // One press moves one whole photograph. Left to itself the browser would nudge the strip a few pixels and snap back.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.key === "ArrowRight" ? active + 1 : event.key === "ArrowLeft" ? active - 1 : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (target === null) return;
    event.preventDefault();
    go(target);
  };

  if (count === 0) {
    return (
      <div className={FRAME}>
        <div className={cn(STAGE, "grid place-items-center")}>
          <p className="flex flex-col items-center gap-3 px-4 text-center text-sm text-fg-60">
            <CategoryGlyph type={type} className="size-10 text-fg-45" />
            No photograph yet
          </p>
        </div>
      </div>
    );
  }

  const arrow =
    "absolute top-1/2 z-[1] hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-hair-16 bg-noir/80 text-fg transition-[border-color,opacity] duration-200 hover:border-hair-gold-strong focus-visible:outline-gold-bright disabled:pointer-events-none disabled:opacity-0 [@media(hover:hover)]:grid";

  return (
    <div className={FRAME} role="group" aria-roledescription="carousel" aria-label={`Photos of ${name}`}>
      {/* The ::after is an inset hairline, so a pale photograph keeps a crisp edge against the mat. */}
      <div className={cn(STAGE, "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]")}>
        <div
          ref={scroller}
          className="scroll-x h-full snap-x snap-mandatory rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright"
          tabIndex={count > 1 ? 0 : undefined}
          role={count > 1 ? "region" : undefined}
          aria-label={count > 1 ? "Photos. Swipe, use the arrow keys or pick a thumbnail to change photo." : undefined}
          onKeyDown={count > 1 ? onKeyDown : undefined}
        >
          {images.map((image, index) => (
            <div key={image.publicId} className="relative h-full min-w-full snap-center" aria-hidden={index !== active}>
              <MediaImg image={image} sizes={MAIN_SIZES} fill priority={index === 0} alt={image.alt || name} />
            </div>
          ))}
        </div>

        {count > 1 ? (
          <>
            <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous photo" className={cn(arrow, "left-3")}>
              <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => go(active + 1)} disabled={active === count - 1} aria-label="Next photo" className={cn(arrow, "right-3")}>
              <ChevronRight aria-hidden className="size-5" strokeWidth={1.75} />
            </button>
            <p className="pointer-events-none absolute right-3 bottom-3 z-[1] rounded-full border border-hair-16 bg-noir/80 px-2.5 py-0.5 text-sm leading-[1.4] font-medium tracking-normal text-fg tabular-nums" aria-live="polite">
              <span className="sr-only">Photo </span>
              {active + 1} / {count}
            </p>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        // The padding and the negative margin leave room for the gold ring, which would otherwise be clipped by the scrolling row.
        <ul className="scroll-x -m-1 gap-2 p-1" aria-label="Choose a photo">
          {images.map((image, index) => {
            const selected = index === active;
            return (
              <li key={image.publicId} className="shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => go(index)}
                  aria-label={`Show photo ${index + 1} of ${count}`}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "relative block size-14 overflow-hidden rounded-lg bg-noir-sunken transition-opacity duration-200 focus-visible:outline-offset-4 focus-visible:outline-gold-bright min-[22.5rem]:size-16 min-[67.5rem]:size-[4.5rem]",
                    // Selected: a gold ring with a dark gap inside it. The others are dimmed and carry a hairline.
                    selected ? "ring-2 ring-gold-bright ring-offset-2 ring-offset-noir-raised" : "opacity-60 ring-1 ring-hair-16 hover:opacity-100 focus-visible:opacity-100",
                  )}
                >
                  <MediaImg image={image} sizes="72px" fill alt="" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
