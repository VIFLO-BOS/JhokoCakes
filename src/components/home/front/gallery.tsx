import type { CSSProperties } from "react";
import { MediaImg } from "@/components/brand/media-image";
import type { GalleryBentoProps, GalleryCard } from "@/components/home/front/types";
import { BlurText, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { cn } from "@/lib/utils";

/** A paragraph longer than this is shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_TEXT_MAX_WORDS = 30;

/**
 * Slot 7 of the home page: gallery photographs (the template's "Results" bento).
 * Split header with the button at the far right from 810px (centred on phones, as the template
 * centres this one header there), then two wide cards over three narrower ones, 24px apart. With three
 * photographs they are one row of narrow cards; with one or two they are wide cards.
 * Below 810px the template stacks the cards in one column; from 640px ours stand two by two, so
 * a card keeps its phone proportions on a small tablet, and an odd last card takes the full row.
 * Renders nothing when there is no photograph to show.
 */
export function GalleryBento({ text, cta, items }: GalleryBentoProps) {
  if (items.length === 0) return null;
  // Five or more: the first two are wide. Three: all narrow. One, two or four: all wide.
  const wideCount = items.length >= 5 ? 2 : items.length === 3 ? 0 : items.length;
  // The width that sets the heading on two balanced lines, as every heading in the template stands. In em of the heading's own size, so the break
  // is the same at every screen width: 0.29em a character is about seven tenths of the text's natural width. Never under 5.5em, never over the template's box here (730px at 72px).
  const headingMeasure = `${Math.min(Math.max(text.title.trim().length * 0.29, 5.5), 10.14).toFixed(2)}em`;
  return (
    <section id="gallery" aria-labelledby="gallery-heading" style={{ "--h2-measure": headingMeasure } as CSSProperties} className="container-site section-space">
      <SectionHeader
        id="gallery-heading"
        align="split"
        tag={text.tag}
        title={text.title}
        lead={text.lead}
        // From 810px the lead and the button share a row, both starting 40px under the heading (the shared header makes the row at 1024px and rests a short lead on the button's foot).
        className="max-[50.5625rem]:items-center max-[50.5625rem]:text-center [&>h2]:max-w-(--h2-measure) [&>h2]:text-balance min-[50.625rem]:[&>div:last-child]:flex-row min-[50.625rem]:[&>div:last-child]:items-start min-[50.625rem]:[&>div:last-child]:justify-between"
        leadClassName="max-w-[33.375rem] max-[50.5625rem]:mx-auto"
        action={
          <PillLink href={cta.href} className="max-[50.5625rem]:mx-auto">
            {cta.label}
          </PillLink>
        }
      />
      <RevealGroup as="ul" delay={0.3} stagger={0.1} className="mt-15 grid grid-cols-1 gap-6 sm:grid-cols-2 min-[50.625rem]:mt-20 min-[50.625rem]:grid-cols-6">
        {items.map((item, index) => {
          const wide = index < wideCount;
          // In the two-column range an odd last card has the row to itself.
          const lone = index === items.length - 1 && items.length % 2 === 1;
          return (
            <RevealItem as="li" key={item.id} className={cn("flex min-w-0", lone && "sm:max-[50.5625rem]:col-span-2", wide ? "min-[50.625rem]:col-span-3" : "min-[50.625rem]:col-span-2")}>
              <BentoCard item={item} wide={wide} lone={lone} />
            </RevealItem>
          );
        })}
      </RevealGroup>
    </section>
  );
}

/**
 * One bento card: the photograph with the tag chip at its lower left, then the title (its last
 * word running from white into gold) and the paragraph. At 390px the photograph has the template's phone
 * heights (358px in a wide card, 228px in a narrow one). A wide card keeps 358px up to 810px; a
 * narrow one keeps its shape instead, so it never becomes a thin strip. `lone` marks a card that
 * fills a row by itself between 640px and 810px: there it takes the wide shape.
 */
function BentoCard({ item, wide, lone }: { item: GalleryCard; wide: boolean; lone: boolean }) {
  const words = item.title.trim().split(/\s+/);
  const lastWord = words.pop() ?? "";
  const firstWords = words.join(" ");
  return (
    <article className="card-noir flex w-full min-w-0 flex-col border-hair-16 p-3 pb-[1.375rem] 2xs:p-4 2xs:pb-[1.375rem]">
      <div
        className={cn(
          "relative w-full shrink-0 overflow-hidden rounded-lg bg-noir-sunken",
          wide
            ? "aspect-[318/358] min-[24.375rem]:aspect-auto min-[24.375rem]:h-[22.375rem] min-[50.625rem]:aspect-[611/358] min-[50.625rem]:h-auto"
            : "aspect-[318/228] min-[50.625rem]:aspect-[389/228]",
          !wide && lone && "sm:max-[50.5625rem]:aspect-[611/358]",
        )}
      >
        {/* When the stored description is printed under the title, the photograph needs no second copy of it. */}
        <MediaImg
          image={item.image}
          fill
          sizes={
            wide
              ? "(min-width: 1440px) 611px, (min-width: 810px) 43vw, (min-width: 640px) 45vw, 90vw"
              : lone
                ? "(min-width: 1440px) 389px, (min-width: 810px) 28vw, 90vw"
                : "(min-width: 1440px) 389px, (min-width: 810px) 28vw, (min-width: 640px) 45vw, 90vw"
          }
          alt={item.description ? "" : undefined}
        />
        {item.isSample ? (
          <span className="absolute top-3 left-3 inline-flex min-h-7 items-center rounded-full border border-hair-16 bg-noir/70 px-3 text-sm text-fg-80 2xs:top-4 2xs:left-4">Sample</span>
        ) : null}
        <span className="absolute bottom-3 left-3 inline-flex min-h-8 max-w-[calc(100%-1.5rem)] items-center rounded-full bg-noir/65 px-3.5 break-anywhere text-fg 2xs:bottom-[1.375rem] 2xs:left-6 2xs:max-w-[calc(100%-3rem)]">
          {item.tagLabel}
        </span>
      </div>
      {/* Only the last word runs into gold, as in the template's card titles. It is one piece, so it carries its own gradient. */}
      <h3 className="text-item-title mt-8 break-anywhere">
        {firstWords ? (
          <>
            <BlurText text={firstWords} className="text-fg" />{" "}
          </>
        ) : null}
        <BlurText text={lastWord} unit="block" delay={words.length * 0.05} className="text-gilt" />
      </h3>
      {item.description ? (
        item.description.trim().split(/\s+/).length <= BLUR_TEXT_MAX_WORDS ? (
          <BlurText as="p" text={item.description} delay={0.1} className="mt-6 text-fg-80" />
        ) : (
          <p className="mt-6 text-fg-80">{item.description}</p>
        )
      ) : null}
    </article>
  );
}
