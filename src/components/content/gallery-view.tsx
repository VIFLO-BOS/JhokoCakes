"use client";

import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { GALLERY_TAG_LABELS, type GalleryItem } from "@/modules/content/types";
import { MediaImg } from "@/components/brand/media-image";
import { SampleChip } from "@/components/content/parts";
import { BlurText, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type GalleryPhoto = Pick<GalleryItem, "id" | "image" | "caption" | "tag" | "isSample">;

/**
 * Which cards are wide. The grid repeats the home page's gallery: a row of two wide cards, then a
 * row of three narrower ones. The end of the list is arranged so that no card is left alone in a
 * row: three make a narrow row, and one, two or four make wide rows.
 */
function widths(total: number): boolean[] {
  const wide: boolean[] = [];
  let left = total;
  while (left > 0) {
    if (left === 3) {
      wide.push(false, false, false);
      break;
    }
    if (left <= 2 || left === 4) {
      for (let index = 0; index < left; index += 1) wide.push(true);
      break;
    }
    wide.push(true, true);
    left -= 2;
    if (left !== 4) {
      wide.push(false, false, false);
      left -= 3;
    }
  }
  return wide;
}

const roundButton =
  "grid size-11 shrink-0 place-items-center rounded-full border border-hair-16 bg-fg/5 text-fg-80 transition-colors duration-200 hover:border-gold-shade hover:text-fg [&_svg]:size-5";

/**
 * The gallery: the home page's photograph cards (photograph, tag chip, the caption as the title)
 * in its two-then-three grid, each opening a larger view. In the larger view the arrow keys (or
 * the buttons) move between photos; closing returns focus to the card of the photo last shown.
 */
export function GalleryView({ items }: { items: GalleryPhoto[] }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const total = items.length;
  const current = items[index];
  const wide = widths(total);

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
      <RevealGroup as="ul" delay={0.2} stagger={0.08} className="grid grid-cols-1 gap-6 sm:grid-cols-2 min-[50.625rem]:grid-cols-6">
        {items.map((item, position) => {
          const title = item.caption || GALLERY_TAG_LABELS[item.tag];
          const words = title.trim().split(/\s+/);
          const lastWord = words.pop() ?? "";
          const firstWords = words.join(" ");
          const isWide = wide[position] ?? true;
          // In the two-column range an odd last card has the row to itself.
          const lone = position === total - 1 && total % 2 === 1;
          return (
            <RevealItem as="li" key={item.id} className={cn("flex min-w-0", lone && "sm:max-[50.5625rem]:col-span-2", isWide ? "min-[50.625rem]:col-span-3" : "min-[50.625rem]:col-span-2")}>
              <article className="card-noir flex w-full min-w-0 flex-col border-hair-16 p-3 pb-[1.375rem] 2xs:p-4 2xs:pb-[1.375rem]">
                <button
                  ref={(element) => {
                    thumbs.current[position] = element;
                  }}
                  type="button"
                  onClick={() => {
                    setIndex(position);
                    setOpen(true);
                  }}
                  aria-label={`View larger: ${item.caption || item.image.alt || `Photo ${position + 1}`}`}
                  aria-haspopup="dialog"
                  className={cn(
                    "group relative block w-full shrink-0 overflow-hidden rounded-lg bg-noir-sunken",
                    isWide
                      ? "aspect-[318/358] min-[24.375rem]:aspect-auto min-[24.375rem]:h-[22.375rem] min-[50.625rem]:aspect-[611/358] min-[50.625rem]:h-auto"
                      : "aspect-[318/228] min-[50.625rem]:aspect-[389/228]",
                    !isWide && lone && "sm:max-[50.5625rem]:aspect-[611/358]",
                  )}
                >
                  <MediaImg
                    image={item.image}
                    fill
                    sizes={isWide ? "(min-width: 1440px) 611px, (min-width: 810px) 43vw, (min-width: 640px) 45vw, 90vw" : "(min-width: 1440px) 389px, (min-width: 810px) 28vw, (min-width: 640px) 45vw, 90vw"}
                    // The first photos are the largest thing on first view.
                    priority={position < 2}
                    // The caption is printed under the photograph, so the image needs no second copy of it.
                    alt=""
                    className="transition-transform duration-[400ms] ease-soft group-hover:scale-[1.03]"
                  />
                  {/* Seeded placeholders are labelled, and are never shown on a production deployment. */}
                  {item.isSample ? <SampleChip className="absolute top-3 left-3 2xs:top-4 2xs:left-4" /> : null}
                  <span className="absolute bottom-3 left-3 inline-flex min-h-8 max-w-[calc(100%-4.5rem)] items-center rounded-full bg-noir/65 px-3.5 text-left break-anywhere text-fg 2xs:bottom-[1.375rem] 2xs:left-6">
                    {GALLERY_TAG_LABELS[item.tag]}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full border border-hair-16 bg-noir/65 text-fg opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 2xs:right-6 2xs:bottom-[1.375rem]"
                  >
                    <Expand className="size-4" />
                  </span>
                </button>
                {/* Only the last word runs into gold, as on the home page's cards. It is one piece, so it carries its own gradient. */}
                <h3 className="text-item-title mt-8 break-anywhere">
                  {firstWords ? (
                    <>
                      <BlurText text={firstWords} className="text-fg" />{" "}
                    </>
                  ) : null}
                  <BlurText text={lastWord} unit="block" delay={words.length * 0.05} className="text-gilt" />
                </h3>
              </article>
            </RevealItem>
          );
        })}
      </RevealGroup>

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
              <DialogTitle className="font-display text-fg">{current.caption || `Photo ${index + 1} of ${total}`}</DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-fg-60">
                <span>{GALLERY_TAG_LABELS[current.tag]}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Photo {index + 1} of {total}
                </span>
                {current.isSample ? <SampleChip /> : null}
              </DialogDescription>
            </DialogHeader>

            <p aria-live="polite" className="sr-only">
              Photo {index + 1} of {total}
              {current.caption ? `: ${current.caption}` : ""}
            </p>

            <div className="mt-4 flex justify-center">
              <div
                className="relative overflow-hidden rounded-lg bg-noir-sunken"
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
                <button type="button" aria-label="Previous photo" onClick={() => show(index - 1)} className={roundButton}>
                  <ChevronLeft aria-hidden="true" />
                </button>
                <p className="min-w-0 text-center text-sm text-fg-60">
                  <span className="hidden xs:inline">Use the arrow keys or buttons to move between photos.</span>
                  <span className="xs:hidden">
                    {index + 1} of {total}
                  </span>
                </p>
                <button type="button" aria-label="Next photo" onClick={() => show(index + 1)} className={roundButton}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
