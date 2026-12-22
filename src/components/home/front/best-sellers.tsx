import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { BestSellersProps } from "@/components/home/front/types";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { SectionHeader } from "@/components/noir/section-header";
import { ProductCard } from "@/components/product/product-card";

/**
 * Slot 2 of the home page: three large product cards under the beam of light.
 * Renders nothing when there is nothing real to show.
 *
 * The beam is drawn here and not with the shared `Beam`: the template's is 725px wide along its
 * hard top edge with sides that fall away at 45 degrees, brightest at the top centre and gone
 * 300px down. A phone sees only its middle, which reads as a band across the screen, exactly as
 * the template's phone layout does. The numbers below were sampled from the template's captures.
 */

/**
 * The beam is one warm fill, and all of its shape is in the mask, so the grain fades with the light
 * and never shows as a grey haze where the beam is dark. Four masks are intersected:
 * brightness across, brightness down, and the two sloping sides.
 */
/** Across: full in the middle, three quarters 140px out, a third 290px out, a tenth 390px out, nothing 450px out. The template's light sits a little left of the box's middle. */
const BEAM_ACROSS =
  "linear-gradient(90deg, transparent 15%, rgb(0 0 0 / 0.04) 17.3%, rgb(0 0 0 / 0.11) 20.3%, rgb(0 0 0 / 0.2) 23.3%, rgb(0 0 0 / 0.3) 26.4%, rgb(0 0 0 / 0.41) 29.4%, rgb(0 0 0 / 0.52) 32.4%, rgb(0 0 0 / 0.65) 35.4%, rgb(0 0 0 / 0.75) 38.4%, rgb(0 0 0 / 0.85) 41.5%, rgb(0 0 0 / 0.93) 44.5%, #000 49%, rgb(0 0 0 / 0.93) 53.5%, rgb(0 0 0 / 0.85) 56.5%, rgb(0 0 0 / 0.75) 59.6%, rgb(0 0 0 / 0.65) 62.6%, rgb(0 0 0 / 0.52) 65.6%, rgb(0 0 0 / 0.41) 68.6%, rgb(0 0 0 / 0.3) 71.6%, rgb(0 0 0 / 0.2) 74.7%, rgb(0 0 0 / 0.11) 77.7%, rgb(0 0 0 / 0.04) 80.7%, transparent 83%)";
/** Down: two thirds by 50px, half by 100px, a quarter by 170px, nothing at 300px. */
const BEAM_DOWN =
  "linear-gradient(180deg, #000 0%, rgb(0 0 0 / 0.86) 8%, rgb(0 0 0 / 0.69) 17%, rgb(0 0 0 / 0.5) 33%, rgb(0 0 0 / 0.35) 47%, rgb(0 0 0 / 0.24) 57%, rgb(0 0 0 / 0.11) 77%, rgb(0 0 0 / 0.05) 88%, transparent 100%)";
/** The sides fall away at 45 degrees from a top edge that runs from 388px to 1114px on a 1440px screen (a little right of centre, as the template's is), each feathered over 5px. The light across is already faint there, so they are gone about 100px down. */
const BEAM_SIDES = "linear-gradient(135deg, transparent 231px, #000 236px), linear-gradient(225deg, transparent 187px, #000 192px)";
const BEAM_MASK = `${BEAM_ACROSS}, ${BEAM_DOWN}, ${BEAM_SIDES}`;
const BEAM: CSSProperties = {
  backgroundImage: "linear-gradient(90deg, #865512 22%, #8c5d18 49%, #865512 76%)",
  maskImage: BEAM_MASK,
  WebkitMaskImage: BEAM_MASK,
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

/** The photograph is the card's width less its padding: 366px in a 430px card. Three across from 810px, where the template leaves its phone layout; below that the stacked card is at most 500px wide. */
const CARD_SIZES = "(min-width: 1440px) 366px, (min-width: 810px) 30vw, (min-width: 540px) 500px, 92vw";

/**
 * Below 810px the cards are stacked, as on the template's phone layout, in a centred column of at
 * most 500px: the template's stacked card is about 350px wide, and one stretched across a tablet
 * is far too large. One or two products keep the width they would have three across, centred.
 */
const STACKED = "max-w-[31.25rem]";
const GRID = {
  1: "min-[50.625rem]:max-w-[26.875rem] min-[50.625rem]:grid-cols-1",
  2: "min-[50.625rem]:max-w-[54.375rem] min-[50.625rem]:grid-cols-2",
  3: "min-[50.625rem]:max-w-none min-[50.625rem]:grid-cols-3",
} as const;

export function BestSellers({ text, products }: BestSellersProps) {
  const shown = products.slice(0, 3);
  if (shown.length === 0) return null;

  return (
    <section id="best-sellers" aria-labelledby="best-sellers-heading" className="relative overflow-clip">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[40rem] min-[50.625rem]:h-[45rem]">
        <div className="grain absolute top-0 left-1/2 h-[18.75rem] w-[82.8125rem] -translate-x-1/2" style={BEAM} />
        <StarField count={36} seed={21} twinkle glints={9} />
      </div>

      {/* The tag sits 180px under the beam's top edge (80px on a phone); the cards 52px under the lead. */}
      <div className="container-site relative pt-20 min-[50.625rem]:pt-[11.25rem]">
        <SectionHeader id="best-sellers-heading" tag={text.tag} title={text.title} lead={text.lead} className="lg:[&_h2]:max-w-[46rem]" />

        <RevealGroup className={cn("mx-auto mt-[3.25rem] grid grid-cols-1 gap-2.5", STACKED, GRID[shown.length as 1 | 2 | 3])} delay={0.3} stagger={0.1}>
          {shown.map((product) => (
            <RevealItem key={product.id} className="flex min-w-0">
              <ProductCard product={product} size="large" headingLevel="h3" sizes={CARD_SIZES} className="w-full" />
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
