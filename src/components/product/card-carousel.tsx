"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { MediaImage } from "@/modules/catalog/types";
import { MediaImg } from "@/components/brand/media-image";

/**
 * The image area of a product card. With several images it becomes a swipeable carousel
 * (native scroll-snap, so touch behaves as people expect) with indicator dots; with one,
 * it is a plain image. Every slide links to the product.
 */

type Props = { images: MediaImage[]; href: string; name: string; sizes: string; priority?: boolean };

export function CardCarousel({ images, href, name, sizes, priority }: Props) {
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
    const next = (index + count) % count;
    element.scrollTo({ left: next * element.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  if (count <= 1) {
    const image = images[0];
    return (
      <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0 block">
        {image ? <MediaImg image={image} sizes={sizes} fill priority={priority} alt="" className="transition-transform duration-500 ease-brand group-hover/card:scale-[1.03]" /> : null}
      </Link>
    );
  }

  return (
    <div role="group" aria-roledescription="carousel" aria-label={`Photos of ${name}`} className="absolute inset-0">
      <div ref={scroller} className="scroll-x h-full snap-x snap-mandatory">
        {images.map((image, index) => (
          <Link key={image.publicId} href={href} tabIndex={-1} aria-hidden className="relative block h-full min-w-full snap-center">
            <MediaImg image={image} sizes={sizes} fill priority={priority && index === 0} alt="" />
          </Link>
        ))}
      </div>

      {/* Arrows for pointer devices; touch users swipe. */}
      <button
        type="button"
        onClick={() => go(active - 1)}
        aria-label="Previous photo"
        className="absolute left-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-ivory/90 text-espresso opacity-0 shadow-card transition-opacity duration-200 hover:bg-white focus-visible:opacity-100 group-hover/card:opacity-100 [@media(hover:hover)]:grid"
      >
        <ChevronLeft className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => go(active + 1)}
        aria-label="Next photo"
        className="absolute right-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-ivory/90 text-espresso opacity-0 shadow-card transition-opacity duration-200 hover:bg-white focus-visible:opacity-100 group-hover/card:opacity-100 [@media(hover:hover)]:grid"
      >
        <ChevronRight className="size-4" />
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden>
        {images.map((image, index) => (
          <span key={image.publicId} className={cn("h-1.5 rounded-full transition-all duration-300 ease-brand", index === active ? "w-4 bg-white" : "w-1.5 bg-white/60")} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        Photo {active + 1} of {count}
      </p>
    </div>
  );
}
