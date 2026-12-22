"use client";

import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { InquiryImageView } from "@/modules/custom-orders";

/**
 * A request's reference photos. They are private, so each arrives as a short-lived signed URL
 * built on the server after the access check; the public image loader cannot serve them.
 * Choosing one opens it larger in a dialog. `tone="noir"` uses the dark storefront's colours (the dashboard uses the default).
 */
export function InquiryPhotos({ images, tone }: { images: readonly InquiryImageView[]; tone?: "noir" }) {
  const noir = tone === "noir";
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) return <p className={noir ? "text-fg-60" : "text-sm text-muted"}>No photos were added.</p>;

  const current = open === null ? null : images[open];
  const step = (by: -1 | 1) => setOpen((index) => (index === null ? null : (index + by + images.length) % images.length));

  return (
    <>
      <ul className="grid grid-cols-2 gap-2.5 xs:grid-cols-3 lg:grid-cols-4">
        {images.map((image, index) => (
          <li key={image.thumbUrl}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={`View reference photo ${index + 1} of ${images.length} larger`}
              className={cn("group/photo relative block aspect-square w-full overflow-hidden border", noir ? "rounded-lg border-hair-10 bg-noir-sunken" : "rounded-control border-line bg-blush")}
            >
              {/* A plain img: private photos are served by signed URL, not the public image loader. */}
              <img src={image.thumbUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-300 ease-brand group-hover/photo:scale-[1.03]" />
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={current !== null && current !== undefined} onOpenChange={(next) => (next ? null : setOpen(null))}>
        {current && open !== null ? (
          <DialogContent className="xs:max-w-3xl">
            <DialogHeader>
              <DialogTitle>
                Reference photo {open + 1} of {images.length}
              </DialogTitle>
              <DialogDescription>Shared by the customer with their request.</DialogDescription>
            </DialogHeader>
            <div className={cn("mt-4 overflow-hidden", noir ? "rounded-lg bg-noir-sunken" : "rounded-media bg-ivory-deep")}>
              {/* A plain img: private photos are served by signed URL, not the public image loader. */}
              <img src={current.fullUrl} alt={`Reference photo ${open + 1}`} width={current.width} height={current.height} className="mx-auto h-auto max-h-[65dvh] w-auto max-w-full object-contain" />
            </div>
            <div className="mt-4 flex flex-col gap-2 xs:flex-row xs:items-center xs:justify-between">
              {images.length > 1 ? (
                <div className="flex gap-2">
                  <Button variant="secondary" size="icon" aria-label="Previous photo" onClick={() => step(-1)}>
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <Button variant="secondary" size="icon" aria-label="Next photo" onClick={() => step(1)}>
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <span />
              )}
              <Button asChild variant="ghost">
                <a href={current.fullUrl} target="_blank" rel="noopener noreferrer">
                  Open full size
                  <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
