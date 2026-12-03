"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { MediaImage, ProductType } from "@/modules/catalog/types";
import { CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";

/**
 * The product page gallery: one large photograph with thumbnails beneath. The large area is a
 * native scroll-snap strip, so touch users swipe between photos; pointer users get arrows,
 * and the thumbnails work for everyone.
 */

const MAIN_SIZES = "(min-width: 1400px) 640px, (min-width: 1024px) 46vw, 94vw";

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

  if (count === 0) {
    return (
      <div className="grid aspect-square place-items-center rounded-card bg-blush text-cocoa">
        <CategoryGlyph type={type} className="size-12" />
        <span className="sr-only">No photograph yet</span>
      </div>
    );
  }

  const arrow = "absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-ivory/95 text-espresso shadow-card transition-colors duration-150 ease-brand hover:bg-white disabled:opacity-0 [@media(hover:hover)]:grid";

  return (
    <div className="flex min-w-0 flex-col gap-3" role="group" aria-roledescription="carousel" aria-label={`Photos of ${name}`}>
      <div className="relative overflow-hidden rounded-card bg-blush">
        <div
          ref={scroller}
          className="scroll-x aspect-square snap-x snap-mandatory"
          tabIndex={count > 1 ? 0 : undefined}
          role={count > 1 ? "region" : undefined}
          aria-label={count > 1 ? "Photos. Swipe, scroll or use the thumbnails to change photo." : undefined}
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
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => go(active + 1)} disabled={active === count - 1} aria-label="Next photo" className={cn(arrow, "right-3")}>
              <ChevronRight className="size-5" />
            </button>
            <p className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-deep/70 px-2.5 py-1 text-xs font-medium tabular-nums text-ivory" aria-live="polite">
              <span className="sr-only">Photo </span>
              {active + 1} / {count}
            </p>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul className="scroll-x gap-2 p-1" aria-label="Choose a photo">
          {images.map((image, index) => (
            <li key={image.publicId} className="shrink-0 snap-start">
              <button
                type="button"
                onClick={() => go(index)}
                aria-label={`Show photo ${index + 1} of ${count}`}
                aria-current={index === active ? "true" : undefined}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-control bg-blush outline-offset-2 transition-opacity duration-150 ease-brand sm:size-20",
                  index === active ? "ring-2 ring-espresso ring-offset-2 ring-offset-ivory" : "opacity-70 hover:opacity-100",
                )}
              >
                <MediaImg image={image} sizes="80px" fill alt="" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
