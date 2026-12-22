"use client";

import * as Accordion from "@radix-ui/react-accordion";
import { Paragraphs } from "@/components/data/markdown";

/**
 * Questions and answers as separate rounded rows, sized as in the template from 360px (24px question, 32px padding) and eased down below that. A closed row is only an outline; the open row
 * is a raised card with a warm hairline, and its plus becomes a minus. The whole question row is
 * the button. One row is open at a time, and the open one can be closed.
 *
 * Answers are plain text split into paragraphs (never HTML).
 */
export function FaqRows({ items, defaultOpenId, headingLevel = "h3" }: { items: { id: string; question: string; answer: string }[]; defaultOpenId?: string; headingLevel?: "h3" | "h4" }) {
  const Heading = headingLevel;
  return (
    <Accordion.Root type="single" collapsible defaultValue={defaultOpenId} className="flex flex-col gap-[13px]">
      {items.map((item) => (
        <Accordion.Item
          key={item.id}
          value={item.id}
          className="rounded-2xl border border-hair-05 transition-colors duration-300 ease-soft hover:border-hair-16 data-[state=open]:border-hair-warm data-[state=open]:bg-noir-raised"
        >
          <Accordion.Header asChild>
            <Heading className="flex">
              {/* From 360px a one-line row is 88px tall, as in the template: 1px border, 29.8px padding and a 26.4px line.
                  The line stays at 1.1 (the template sets it solid) so the descenders of a two-line question clear the next line; the padding gives the 2.4px back. */}
              <Accordion.Trigger className="group flex min-h-11 w-full min-w-0 items-center justify-between gap-4 rounded-2xl p-4 text-left font-display text-[1.125rem] leading-[1.1] font-normal tracking-normal text-fg-80 2xs:p-6 2xs:text-[1.25rem] min-[22.5rem]:px-8 min-[22.5rem]:py-[29.8px] min-[22.5rem]:text-[1.5rem]">
                <span className="min-w-0 break-anywhere">{item.question}</span>
                {/* Plus that becomes a minus: the upright bar shrinks away when the row opens. */}
                <span aria-hidden="true" className="relative grid size-3.5 shrink-0 place-items-center text-fg-80">
                  <span className="absolute h-px w-full bg-current" />
                  <span className="absolute h-full w-px bg-current transition-transform duration-300 ease-soft group-data-[state=open]:scale-y-0" />
                </span>
              </Accordion.Trigger>
            </Heading>
          </Accordion.Header>
          {/* The pull-up from 320px leaves 16px (24px from 360px, as in the template) between question and answer. It is on the clipping box itself, so no text is cut. */}
          {/* From 360px the question's padding is 29.8px, so 6px is taken back there. */}
          <Accordion.Content className="faq-content 2xs:-mt-2 min-[22.5rem]:-mt-[6px]">
            <Paragraphs text={item.answer} className="px-4 pb-4 text-base leading-[1.4] text-fg-60 2xs:px-6 2xs:pb-6 min-[22.5rem]:px-8 min-[22.5rem]:pb-8" />
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
