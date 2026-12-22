import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { PillLink } from "@/components/noir/pill-button";

type CtaLink = { href: string; label: string };

/**
 * The closing call to action of a content page, in the shape of the home page's closing card: one
 * bordered card the width of the container with the lit curtain folds, film grain and a few stars.
 * Inside, centred: the heading, the lead, one gold button, and up to two quiet text links under it.
 *
 * The space above is the card's own; the footer brings the space below, as it does on the home page.
 */
export function CtaBand({ id, heading, body, primary, secondary = [], className }: { id: string; heading: string; body: string; primary: CtaLink; secondary?: CtaLink[]; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn("container-site pt-[5.35rem] min-[50.625rem]:pt-[7.5rem]", className)}>
      <div className="closing-bg grain relative flex min-h-[26rem] flex-col items-center justify-center overflow-clip rounded-2xl border border-hair-12 px-4 py-11 text-center min-[50.625rem]:min-h-[28rem] md:px-8">
        <StarField count={16} seed={23} twinkle glints={7} />
        <div className="relative flex w-full min-w-0 flex-col items-center">
          {/* The sizes are the home page's closing heading: 24px on a phone, 32px from 640px, a full section heading from 810px. */}
          <BlurText
            as="h2"
            id={id}
            text={heading}
            className="max-w-[45rem] font-display text-[1.5rem] leading-[1.25] font-medium tracking-[-0.03em] text-balance break-anywhere text-fg sm:text-[2rem] min-[50.625rem]:max-w-[11em] min-[50.625rem]:text-section"
          />
          <BlurText as="p" text={body} delay={0.2} className="mt-8 max-w-[36rem] text-lead leading-[1.2] font-medium text-fg-80 min-[50.625rem]:mt-10" />
          <Reveal className="mt-12 flex w-full justify-center min-[50.625rem]:mt-15">
            <PillLink href={primary.href} full={false} className="w-full sm:w-auto">
              {primary.label}
            </PillLink>
          </Reveal>
          {secondary.length > 0 ? (
            <Reveal y={30} delay={0.45} className="mt-5 flex w-full justify-center">
              <ul className="flex max-w-full flex-wrap justify-center gap-x-7">
                {secondary.map((link) => (
                  <li key={link.href} className="min-w-0">
                    <Link href={link.href} className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-[4px] font-medium break-anywhere text-fg-80 transition-colors duration-200 hover:text-gold-bright">
                      {link.label}
                      <ArrowUpRight aria-hidden="true" focusable="false" strokeWidth={1.5} className="size-4 shrink-0 text-gold-bright" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          ) : null}
        </div>
      </div>
    </section>
  );
}
