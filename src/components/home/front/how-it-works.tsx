import { Check, Hand, PackageCheck, ShoppingBag } from "lucide-react";
import type { ReactNode } from "react";
import { MediaImg } from "@/components/brand/media-image";
import { DrawIn } from "@/components/home/front/how-it-works-motion";
import type { HowItWorksProps, OpenDay } from "@/components/home/front/types";
import { BlurText, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { SectionHeader } from "@/components/noir/section-header";
import { cn } from "@/lib/utils";

/**
 * Slot 8 of the home page, the template's "Process" section: a centred header over three glow
 * cards. Each card holds a framed panel with a small drawing, then the step's title and text.
 * The three sit side by side from 810px, the width at which the template leaves its phone layout.
 *
 * The drawings are made from the shop's own data (product photographs, the open days, the order
 * tracker's stage names). They are decoration for assistive technology: each panel is hidden
 * from it, and the card's title and paragraph carry the meaning.
 */
export function HowItWorks({ text, steps, picks, openDays, stages }: HowItWorksProps) {
  const drawings: { frame: string; drawing: ReactNode }[] = [
    // The first panel is a drop zone: a dashed grey outline. The other two have a quiet gold hairline.
    { frame: "border-dashed border-hair-16", drawing: <ChooseDrawing picks={picks} /> },
    { frame: "border-hair-gold-soft", drawing: <DateDrawing openDays={openDays} /> },
    { frame: "border-hair-gold-soft", drawing: <StagesDrawing stages={stages} /> },
  ];

  return (
    <section id="how-it-works" aria-labelledby="how-it-works-heading" className="relative overflow-clip">
      <StarField count={46} seed={83} twinkle />
      <div className="relative container-site section-space">
        {/* The heading is held to two lines on a wide screen, as every heading of the template is. */}
        <SectionHeader id="how-it-works-heading" tag={text.tag} title={text.title} lead={text.lead} className="min-[67.5rem]:[&_h2]:max-w-[44rem]" leadClassName="max-w-[32.125rem]" />
        <RevealGroup as="ol" delay={0.3} stagger={0.1} className="mt-16 grid gap-10 min-[50.625rem]:mt-20 min-[50.625rem]:grid-cols-3 min-[50.625rem]:gap-4 min-[67.5rem]:gap-6">
          {steps.map((step, index) => {
            const panel = drawings[index];
            return (
              // 32px of padding as the template; 20px while three cards share a tablet's width.
              <RevealItem as="li" key={step.title} className="flex min-w-0 flex-col card-noir bg-transparent px-4 py-6 glow-dual min-[50.625rem]:p-5 min-[67.5rem]:p-8">
                {panel ? (
                  <div aria-hidden="true" className={cn("@container relative h-[17.1875rem] overflow-hidden rounded-2xl border bg-noir-raised", panel.frame)}>
                    {panel.drawing}
                  </div>
                ) : null}
                {/* As in the template, the title sharpens letter by letter and the text word by word, in step with the card's rise. The title is set solid (28px on 28px). */}
                <h3 className={cn("text-card-title leading-none text-fg", panel && "mt-[2.3125rem]")}>
                  <BlurText text={step.title} unit="char" delay={0.2 + index * 0.1} />
                </h3>
                <BlurText as="p" text={step.text} delay={0.3 + index * 0.1} className="mt-5 text-fg-80" />
              </RevealItem>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}

/** How far back a photograph sits in the stack: the first is on top and nearly straight. */
const STACK_TILT = ["-rotate-3", "translate-x-1 translate-y-1.5 rotate-3", "translate-x-2 translate-y-3 rotate-[8deg]"] as const;

/** Step 1: a basket tile with real product photographs being dropped on it, and how many there are. */
function ChooseDrawing({ picks }: Pick<HowItWorksProps, "picks">) {
  const stack = picks.slice(0, STACK_TILT.length);
  return (
    <div className="absolute inset-0 grid place-items-center pb-7">
      <div className="relative size-27">
        <DrawIn delay={0.2} className="absolute inset-0 grid place-items-center rounded-2xl border-2 border-dashed border-gold-shade bg-[rgb(var(--glow)/0.14)]">
          <ShoppingBag className="size-10 text-gold-bright" strokeWidth={1.5} />
        </DrawIn>
        {stack.length > 0 ? (
          <div className="absolute top-[78%] left-[58%] h-13 w-19">
            {/* Painted back to front, so the first product ends up on top. */}
            {stack
              .map((pick, depth) => ({ pick, depth }))
              .reverse()
              .map(({ pick, depth }) => (
                <DrawIn
                  key={pick.id}
                  delay={0.4 + (stack.length - 1 - depth) * 0.1}
                  className={cn("absolute inset-0 overflow-hidden rounded-md border border-fg/70 bg-noir-sunken", STACK_TILT[depth])}
                >
                  <MediaImg image={pick.image} fill sizes="76px" alt="" />
                </DrawIn>
              ))}
            <DrawIn delay={0.7} className="absolute -top-4 -left-3.5 text-fg-80">
              <Hand className="size-5 -rotate-12 fill-noir-raised" strokeWidth={1.5} />
            </DrawIn>
            <DrawIn as="span" delay={0.8} className="absolute -top-2.5 -right-2.5 grid size-5 place-items-center rounded-full bg-gold-bright text-xs leading-none font-semibold text-gold-ink">
              {stack.length}
            </DrawIn>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** "Monday to Saturday" when the open days run together, otherwise how many there are. */
function openDaysSummary(openDays: OpenDay[]): string {
  const open = openDays.flatMap((day, index) => (day.open ? [{ index, name: day.name }] : []));
  const first = open[0];
  const last = open[open.length - 1];
  if (!first || !last) return "No open days set";
  if (open.length === openDays.length) return "Open every day";
  if (open.length === 1) return first.name;
  if (last.index - first.index + 1 === open.length) return `${first.name} to ${last.name}`;
  return `${open.length} days a week`;
}

/** Step 2: the week, with a gold tick on each day the shop is open (from the hours settings). */
function DateDrawing({ openDays }: Pick<HowItWorksProps, "openDays">) {
  const openCount = openDays.filter((day) => day.open).length;
  const share = openDays.length > 0 ? (openCount / openDays.length) * 100 : 0;
  return (
    <div className="absolute inset-0 flex flex-col p-3 @[16rem]:p-5">
      <DrawIn delay={0.2}>
        <p className="text-xs text-fg-45">Opening days</p>
        <p className="mt-1 font-display text-lg leading-[1.2] font-medium tracking-[-0.03em] text-fg @[16rem]:text-[1.375rem]">{openDaysSummary(openDays)}</p>
      </DrawIn>
      <DrawIn delay={0.3} className="mt-3 w-4/5 rule-fade-start" />
      <ul className="mt-auto grid grid-cols-7 gap-1 @[16rem]:gap-1.5">
        {openDays.map((day, index) => (
          <DrawIn as="li" key={day.day} delay={0.4 + index * 0.1} className="flex min-w-0 flex-col items-center gap-1.5">
            <span className={cn("text-xs leading-none font-medium", day.open ? "text-fg-80" : "text-fg-45")}>
              {/* Seven three-letter labels do not fit a very narrow panel: there, the first letter stands in. */}
              <span className="@[16rem]:hidden">{day.label.slice(0, 1)}</span>
              <span className="hidden @[16rem]:inline">{day.label}</span>
            </span>
            <span className={cn("grid aspect-square w-full max-w-8 place-items-center rounded-full", day.open ? "bg-linear-to-b from-gold-hi via-gold to-gold-shade text-gold-ink" : "bg-fg/10")}>
              {day.open ? <Check className="size-1/2" strokeWidth={3} /> : null}
            </span>
          </DrawIn>
        ))}
      </ul>
      <DrawIn delay={1.1} className="mt-auto">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-[1.75rem] leading-none text-gold-light">
            {openCount} / {openDays.length}
          </span>
          <span className="text-xs text-fg-80">{openCount === 1 ? "day open" : "days open"}</span>
        </p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-fg/10">
          <div className="h-full rounded-full bg-linear-to-r from-gold-shade to-gold-light" style={{ width: `${share.toFixed(2)}%` }} />
        </div>
      </DrawIn>
    </div>
  );
}

const STAGE_MARKER = {
  done: "bg-linear-to-b from-gold-hi via-gold to-gold-shade text-gold-ink",
  current: "border border-gold-bright bg-noir-raised",
  next: "border border-hair-16 bg-noir-raised",
} as const;

const STAGE_CHIP = {
  done: "bg-[rgb(var(--glow)/0.18)] text-gold-light",
  current: "border border-hair-gold bg-[rgb(var(--glow)/0.08)] text-fg",
  next: "border border-hair-10 bg-fg/5 text-fg-60",
} as const;

/** Step 3: the order tracker's own stages as a short list, drawn as an order that is part of the way through. */
function StagesDrawing({ stages }: Pick<HowItWorksProps, "stages">) {
  const shown = stages.slice(0, 5);
  const half = Math.ceil(shown.length / 2);
  return (
    <>
      {/* The panel's own light, from the right edge. */}
      <div className="absolute inset-0 bg-[radial-gradient(55%_62%_at_100%_42%,rgb(var(--glow)/0.26),transparent_72%)]" />
      {/* As in the template, the drawing sits in the middle of the panel with the light to its right. */}
      <div className="absolute inset-0 grid place-items-center p-3 @[16rem]:px-8 @[16rem]:py-5">
        <div className="flex max-w-full min-w-0 flex-col gap-4">
          <DrawIn delay={0.2}>
            <PackageCheck className="size-9 text-gold-bright" strokeWidth={1.25} />
          </DrawIn>
          <div className="relative">
            <DrawIn delay={0.5} className="absolute top-3 bottom-3 left-[0.71875rem] w-px bg-hair-16" />
            <ol className="relative flex flex-col gap-2.5">
              {shown.map((stage, index) => {
                const state = index === 0 ? "done" : index === 1 ? "current" : "next";
                return (
                  // As in the template, the upper rows come in from the right and the lower ones from the left.
                  <DrawIn as="li" key={stage.key} from={index < half ? "right" : "left"} delay={0.6 + index * 0.1} className="flex min-w-0 items-center gap-3">
                    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", STAGE_MARKER[state])}>
                      {state === "done" ? <Check className="size-3" strokeWidth={3} /> : state === "current" ? <span className="size-2 rounded-full bg-gold-bright" /> : null}
                    </span>
                    <span className={cn("min-w-0 rounded-full px-2.5 py-1.5 text-[0.8125rem] leading-none font-medium break-anywhere", STAGE_CHIP[state])}>{stage.label}</span>
                  </DrawIn>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </>
  );
}
