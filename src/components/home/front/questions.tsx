import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { QuestionsProps } from "@/components/home/front/types";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { FaqRows } from "@/components/noir/faq-rows";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * Slot 11 of the home page: the questions staff marked for the home page. From 810px (where the
 * template's layouts change) it is two columns: the header at the left (556 of 1312px), which
 * stays under the navigation while the rows scroll past, and the rows at the right (644px),
 * 112px away at full width. Below that the header sits above the rows, and the lead is the
 * template's left-aligned phone lead (20px on 24px, medium, 80% white). The first row is open.
 * Renders nothing without questions.
 *
 * The header is built here and not with `SectionHeader`: this section's spacing is its own in the
 * template (42px from tag to heading and 10px from heading to lead on a wide screen; 20px and
 * 40px on a phone).
 */
export function Questions({ text, links, items }: QuestionsProps) {
  if (items.length === 0) return null;

  return (
    <section id="questions" aria-labelledby="questions-heading" className="container-site section-space">
      <div className="min-[50.625rem]:grid min-[50.625rem]:grid-cols-[minmax(0,556fr)_minmax(0,644fr)] min-[50.625rem]:items-start min-[50.625rem]:gap-x-[clamp(2.5rem,7.78vw,7rem)]">
        <div className="flex min-w-0 flex-col items-start min-[50.625rem]:sticky min-[50.625rem]:top-[calc(var(--nav-h)+1rem)]">
          <TagPill>{text.tag}</TagPill>
          <BlurText as="h2" id="questions-heading" text={text.title} className="mt-5 max-w-full text-section text-fg min-[50.625rem]:mt-[2.625rem]" />
          <BlurText
            as="p"
            text={text.lead}
            delay={0.1}
            className="mt-10 max-w-[34.75rem] text-lead text-fg-60 max-[50.5625rem]:text-[1.125rem] max-[50.5625rem]:leading-[1.2] max-[50.5625rem]:font-medium max-[50.5625rem]:text-fg-80 max-[50.5625rem]:min-[22.5rem]:text-[1.25rem] min-[50.625rem]:mt-2.5"
          />
          {links.length > 0 ? (
            // The links add nothing to the distance between lead and rows on a phone: 12px, a 44px target, then 24px, which is the template's 80px.
            <ul className="mt-3 flex flex-wrap gap-x-7 min-[50.625rem]:mt-5">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="group inline-flex min-h-11 items-center gap-1.5 rounded-[4px] font-medium text-fg-80 transition-colors duration-200 hover:text-gold-bright">
                    {link.label}
                    <ArrowUpRight aria-hidden="true" focusable="false" strokeWidth={1.5} className="size-4 shrink-0 text-gold-bright" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <Reveal className="mt-6 min-w-0 min-[50.625rem]:mt-0">
          <FaqRows items={items} defaultOpenId={items[0]?.id} />
        </Reveal>
      </div>
    </section>
  );
}
