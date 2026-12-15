"use client";

import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { GALLERY_TAG_LABELS, type GalleryItem } from "@/modules/content/types";
import { MediaImg } from "@/components/brand/media-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type GalleryPhoto = Pick<GalleryItem, "id" | "image" | "caption" | "tag" | "isSample">;

/**
 * The gallery: photographs in balanced columns at their own proportions, each opening a larger view.
 * In the larger view the arrow keys (or the buttons) move between photos; closing returns focus to
 * the thumbnail of the photo last shown.
 */
export function GalleryView({ items }: { items: GalleryPhoto[] }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const total = items.length;
  const current = items[index];

  const show = (next: number) => setIndex(((next % total) + total) % total);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (total < 2) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      show(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      show(0);
    } else if (event.key === "End") {
      event.preventDefault();
      show(total - 1);
    }
  };

  return (
    <>
      <ul className="columns-1 gap-4 xs:columns-2 lg:columns-3 lg:gap-5">
        {items.map((item, position) => {
          const label = item.caption || item.image.alt || `Photo ${position + 1}`;
          return (
            <li key={item.id} className="mb-4 break-inside-avoid lg:mb-5">
              <figure className="min-w-0">
                <button
                  ref={(element) => {
                    thumbs.current[position] = element;
                  }}
                  type="button"
                  onClick={() => {
                    setIndex(position);
                    setOpen(true);
                  }}
                  aria-label={`View larger: ${label}`}
                  aria-haspopup="dialog"
                  className="group relative block w-full overflow-hidden rounded-media bg-blush"
                >
                  <MediaImg
                    image={item.image}
                    sizes="(min-width: 1400px) 420px, (min-width: 1024px) 31vw, (min-width: 480px) 46vw, 94vw"
                    // The first photos are the largest thing on first view.
                    priority={position < 2}
                    className="transition-transform duration-300 ease-brand group-hover:scale-[1.03]"
                  />
                  <span aria-hidden className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full bg-ivory/90 text-espresso opacity-0 shadow-card transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <Expand className="size-4" />
                  </span>
                  {/* Seeded placeholders are labelled, and are never shown on a production deployment. */}
                  {item.isSample ? (
                    <Badge tone="neutral" size="sm" className="absolute top-3 left-3 shadow-card">
                      Sample
                    </Badge>
                  ) : null}
                </button>
                <figcaption className="mt-2.5 flex min-w-0 flex-col gap-0.5 px-1">
                  {item.caption ? <span className="break-anywhere text-espresso">{item.caption}</span> : null}
                  <span className="text-eyebrow text-champagne-ink">{GALLERY_TAG_LABELS[item.tag]}</span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>

      <Dialog open={open} onOpenChange={setOpen}>
        {current ? (
          <DialogContent
            className="xs:max-w-5xl"
            onKeyDown={onKeyDown}
            onCloseAutoFocus={(event) => {
              // Return to the photo last shown, not the one first opened.
              event.preventDefault();
              thumbs.current[index]?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{current.caption || `Photo ${index + 1} of ${total}`}</DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{GALLERY_TAG_LABELS[current.tag]}</span>
                <span aria-hidden>·</span>
                <span>
                  Photo {index + 1} of {total}
                </span>
                {current.isSample ? (
                  <Badge tone="neutral" size="sm">
                    Sample
                  </Badge>
                ) : null}
              </DialogDescription>
            </DialogHeader>

            <p aria-live="polite" className="sr-only">
              Photo {index + 1} of {total}
              {current.caption ? `: ${current.caption}` : ""}
            </p>

            <div className="mt-4 flex justify-center">
              <div
                className="relative overflow-hidden rounded-media bg-blush"
                style={{
                  aspectRatio: `${current.image.width} / ${current.image.height}`,
                  // As wide as the panel allows, but never taller than about two thirds of the screen.
                  width: `min(100%, calc(62dvh * ${(current.image.width / current.image.height).toFixed(4)}))`,
                }}
              >
                <MediaImg key={current.id} image={current.image} sizes="(min-width: 1100px) 1000px, 94vw" fill />
              </div>
            </div>

            {total > 1 ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                <Button variant="secondary" size="icon" aria-label="Previous photo" onClick={() => show(index - 1)}>
                  <ChevronLeft aria-hidden />
                </Button>
                <p className="min-w-0 text-center text-sm text-cocoa">
                  <span className="hidden xs:inline">Use the arrow keys or buttons to move between photos.</span>
                  <span className="xs:hidden">
                    {index + 1} / {total}
                  </span>
                </p>
                <Button variant="secondary" size="icon" aria-label="Next photo" onClick={() => show(index + 1)}>
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            ) : null}
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
