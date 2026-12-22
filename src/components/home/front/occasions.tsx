import Link from "next/link";
import { Baby, Briefcase, Cake, CalendarHeart, Gem, Gift, GraduationCap, HandHeart, type LucideIcon } from "lucide-react";
import { OccasionsGlow } from "@/components/home/front/occasions-glow";
import type { OccasionsProps } from "@/components/home/front/types";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeader } from "@/components/noir/section-header";
import { Ticker } from "@/components/noir/ticker";

/**
 * Slot 12 of the home page: the occasions the custom-order form offers, as a looping row of
 * glossy tiles over a glow, two thin rings and a hairline (the template's row of tool icons).
 * Every tile is a link that opens the custom-order form with that occasion chosen, and its name
 * is written under it. The name is the form's own and is never reworded here: it has two lines
 * under the tile, a longer one is cut there with an ellipsis, and the link still carries the full
 * name (read aloud in full, and shown on hover). Every label keeps the height of two lines, so
 * the row is level. Renders nothing when there are no occasions.
 *
 * Sizes are the template's: tiles 110px at a 194px pitch from 810px, 60px at a 94px pitch below.
 * The glow sits a little right of centre (51%) and 3px under the tiles' middle, as measured.
 */

/** A line icon for each occasion the form offers. An occasion added later gets the gift until it is given its own. */
const ICONS: Record<string, LucideIcon> = {
  wedding: Gem,
  birthday: Cake,
  anniversary: CalendarHeart,
  baby_shower: Baby,
  corporate: Briefcase,
  graduation: GraduationCap,
  religious: HandHeart,
  other: Gift,
};

/** The tile's rim: gold catching the light at the top left and again at the bottom right. */
const RIM = "linear-gradient(145deg, #f6e3a1 0%, #d4af37 22%, #6b5016 55%, #96721f 78%, #edd07a 100%)";
/** The tile's face, front to back: warm light from below, a sheen from the top left, the dark body. */
const FACE = "radial-gradient(90% 60% at 50% 108%, rgb(var(--glow) / 0.34), transparent 70%), radial-gradient(120% 95% at 22% 0%, #3d2f17 0%, #1c160e 42%, #0b0805 100%)";
/** The gloss: a pale cap over the upper part of the face with a curved lower edge, as on a glass button. */
const GLOSS = "radial-gradient(135% 100% at 50% 0%, rgb(255 255 255 / 0.2) 0%, rgb(255 255 255 / 0.07) 58%, rgb(255 255 255 / 0.015) 59.5%, transparent 61%)";

/** The glow behind the row from 810px, by distance from its centre. Measured on the template (bright under the middle tile, gone by 300px). */
const GLOW_WIDE =
  "radial-gradient(circle at center, rgb(var(--glow) / 0.74) 0, rgb(var(--glow) / 0.7) 60px, rgb(var(--glow) / 0.62) 75px, rgb(var(--glow) / 0.5) 110px, rgb(var(--glow) / 0.4) 135px, rgb(var(--glow) / 0.33) 150px, rgb(var(--glow) / 0.27) 165px, rgb(var(--glow) / 0.19) 185px, rgb(var(--glow) / 0.09) 215px, rgb(var(--glow) / 0.025) 255px, transparent 300px)";
/** The same on a phone, where the template has only a small glow behind the middle tile. */
const GLOW_NARROW =
  "radial-gradient(circle at center, rgb(var(--glow) / 0.74) 0, rgb(var(--glow) / 0.6) 20px, rgb(var(--glow) / 0.42) 35px, rgb(var(--glow) / 0.25) 45px, rgb(var(--glow) / 0.1) 55px, rgb(var(--glow) / 0.02) 65px, transparent 72px)";
/** The rings fade out above and below the row. */
const RING_MASK = "linear-gradient(180deg, transparent 0%, #000 30%, #000 72%, transparent 100%)";
/** The hairline through the middle of the tiles fades out at both ends. */
const HAIRLINE = "linear-gradient(90deg, transparent 0%, rgb(255 255 255 / 0.07) 18%, rgb(255 255 255 / 0.07) 82%, transparent 100%)";

function Tile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      aria-hidden="true"
      className="block size-[60px] rounded-[15px] p-px transition-[filter] duration-300 ease-soft group-hover:brightness-110 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-gold-bright min-[50.625rem]:size-[110px] min-[50.625rem]:rounded-[27px] min-[50.625rem]:p-[1.5px]"
      style={{ background: RIM }}
    >
      <span className="relative grid size-full place-items-center overflow-hidden rounded-[14px] min-[50.625rem]:rounded-[25.5px]" style={{ background: FACE }}>
        <span className="absolute inset-x-0 top-0 h-[56%]" style={{ background: GLOSS }} />
        <Icon focusable="false" strokeWidth={1.5} className="relative size-[26px] text-gold-light min-[50.625rem]:size-[44px]" />
      </span>
    </span>
  );
}

export function Occasions({ text, events }: OccasionsProps) {
  if (events.length === 0) return null;

  return (
    // `isolate` keeps the glow (drawn behind the header's text) inside this section; the rings are wider than a tablet, so the section clips sideways.
    <section id="occasions" aria-labelledby="occasions-heading" className="relative isolate section-space overflow-x-clip min-[50.625rem]:pb-[16.3125rem]">
      <div className="container-site">
        {/* The template's heading box here is 714px wide at 72px (kept in em, so the heading breaks the same way at every width) and its lead 484px. */}
        <SectionHeader id="occasions-heading" tag={text.tag} title={text.title} lead={text.lead} className="[&>h2]:max-w-[9.92em]" leadClassName="max-w-[30.25rem]" />

        {/* The row starts 140px under the lead (121px on a phone). The ticker has 8px of room above and below for the focus ring. */}
        <div className="relative mt-[7.0625rem] min-[50.625rem]:mt-[8.25rem]">
          {/* A point at the glow's centre; everything in the glow is placed around it. */}
          <div aria-hidden="true" className="pointer-events-none absolute top-[39px] left-[51%] -z-10 size-0 min-[50.625rem]:top-[66px]">
            <OccasionsGlow className="absolute -top-[72px] -left-[72px] size-[144px] min-[50.625rem]:-top-[300px] min-[50.625rem]:-left-[445px] min-[50.625rem]:h-[600px] min-[50.625rem]:w-[890px]">
              <div className="absolute inset-0 min-[50.625rem]:hidden" style={{ background: GLOW_NARROW }} />
              <div className="absolute inset-0 hidden min-[50.625rem]:block" style={{ background: GLOW_WIDE }} />
              {/* The disc behind the middle tile: a faint pale veil with grain over the glow, 290px across. */}
              <div className="grain absolute top-1/2 left-1/2 hidden size-[290px] -translate-1/2 rounded-full bg-fg/5 min-[50.625rem]:block" />
              <div className="absolute inset-x-0 top-[45px] hidden h-[510px] min-[50.625rem]:block" style={{ maskImage: RING_MASK, WebkitMaskImage: RING_MASK }}>
                <div className="absolute top-1/2 left-1/2 size-[534px] -translate-1/2 rounded-full border border-fg/[0.07]" />
                <div className="absolute top-1/2 left-1/2 size-[888px] -translate-1/2 rounded-full border border-fg/[0.07]" />
              </div>
            </OccasionsGlow>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[62px] hidden h-[2px] min-[50.625rem]:block" style={{ background: HAIRLINE }} />

          <Reveal>
            <Ticker label={text.tag} fade className="py-2 [--ticker-gap:8px] min-[50.625rem]:[--ticker-gap:16px]">
              {events.map((event) => (
                <Link
                  key={event.value}
                  href={event.href}
                  draggable={false}
                  title={event.label}
                  className="group flex w-[86px] flex-col items-center gap-3 text-center text-sm leading-[1.3] text-fg-80 outline-none transition-colors duration-300 ease-soft hover:text-fg focus-visible:text-fg min-[50.625rem]:w-[178px] min-[50.625rem]:text-base min-[50.625rem]:leading-[1.4]"
                >
                  <Tile icon={ICONS[event.value] ?? Gift} />
                  {/* Two lines exactly: 14px on 1.3 below 810px, 16px on 1.4 from there. */}
                  <span className="line-clamp-2 min-h-[2.275rem] max-w-full text-balance break-anywhere min-[50.625rem]:min-h-[2.8rem]">{event.label}</span>
                </Link>
              ))}
            </Ticker>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
