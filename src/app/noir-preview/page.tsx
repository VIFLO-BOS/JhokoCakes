import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BrandSymbol, Logo, LogoLink, Monogram } from "@/components/brand/logo";
import { BlurText, CountUp, GlowEnter, MotionRoot, Parallax, Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { Beam, HeroOrb, StarField } from "@/components/noir/backdrops";
import { FaqRows } from "@/components/noir/faq-rows";
import { ArrowDisc, PillButton, PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { SmoothScroll } from "@/components/noir/smooth-scroll";
import { GlowCard, GoldDot, Lozenge } from "@/components/noir/surface";
import { TagPill } from "@/components/noir/tag-pill";
import { Ticker } from "@/components/noir/ticker";
import { Button } from "@/components/ui/button";

/**
 * Development-only sheet of the noir primitives, for reviewers and for the developers building
 * the pages. It is not part of the site: outside development it answers "not found", and a later
 * package deletes it. All text here is sample text.
 */

export const metadata: Metadata = {
  title: "Noir primitives (development preview)",
  robots: { index: false, follow: false },
};

const FAQ_SAMPLE = [
  {
    id: "sample-1",
    question: "Sample question: how far ahead should an order be placed?",
    answer: "Sample answer, first paragraph. This text only shows how an answer is set.\n\nSample answer, second paragraph, to show the space between paragraphs.",
  },
  { id: "sample-2", question: "Sample question: a short one?", answer: "Sample answer." },
  { id: "sample-3", question: "Sample question with a long unbroken value: REFERENCE-0000000000000000000000000000", answer: "Sample answer to show that long values wrap inside a 250px screen." },
];

/** Sample figures for the count-up cards. On the real page every figure is read from the database or settings. */
const STAT_SAMPLE = [
  { label: "Sample: items on the menu", value: 24, suffix: "", note: "Sample sentence pinned to the foot of the card." },
  { label: "Sample: delivery areas", value: 500, suffix: "+", note: "Sample sentence pinned to the foot of the card." },
  { label: "Sample: shortest notice", value: 48, suffix: "hr", note: "Sample sentence pinned to the foot of the card." },
  { label: "Sample: a large figure", value: 1250, suffix: "", note: "A thousands separator and tabular figures." },
];

const CARD_SAMPLE = ["Sample card one", "Sample card two", "Sample card three", "Sample card four", "Sample card five"];
const TILE_SAMPLE = ["Birthday", "Wedding", "Anniversary", "Graduation", "Naming", "Office"];

const GLOWS = ["none", "foot", "strong", "dual"] as const;
const TONES = ["raised", "flush", "sunken"] as const;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="container-site section-space">
      <h2 className="mb-6 font-display text-sm font-normal text-fg-60">{title}</h2>
      {children}
    </section>
  );
}

export default function NoirPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div data-theme="noir">
      {/* The site layout mounts this once for real pages; this page sits outside that layout. */}
      <SmoothScroll />
      <MotionRoot>
        <main id="main" className="pb-24">
          {/* Hero backdrop, orb, stars, load-time blur-in text */}
          <section className="hero-bg relative overflow-clip" aria-labelledby="preview-hero">
            <GlowEnter>
              <HeroOrb />
            </GlowEnter>
            <Parallax distance={-60} className="absolute inset-0">
              <StarField count={50} seed={7} twinkle />
            </Parallax>
            <Parallax distance={-120} className="absolute inset-0">
              <StarField count={24} seed={21} twinkle />
            </Parallax>
            <div className="container-site relative flex flex-col items-center py-24 text-center md:py-32">
              {/* On a phone this sits on the orb: small text there needs a dark fill of its own. */}
              <p className="inline-flex min-h-[34px] max-w-full items-center gap-2 rounded-full border border-hair-16 bg-noir/60 px-4 py-1.5 text-sm text-fg 2xs:text-base">
                <GoldDot />
                <span className="min-w-0 break-anywhere">Noir primitives preview</span>
              </p>
              <h1 id="preview-hero" className="text-hero mt-8 max-w-[64rem] text-fg md:mt-10">
                <BlurText text="Cakes, small chops and drinks," mode="load" delay={0.15} className="sm:block" /> <BlurText text="made fresh to order" mode="load" delay={0.4} className="sm:block" />
              </h1>
              <BlurText
                as="p"
                mode="load"
                delay={0.6}
                text="Sample lead text. Every shared piece the storefront pages are built from is on this page."
                className="text-lead mt-6 max-w-[44ch] text-fg-60 md:mt-10"
              />
              <Reveal onLoad delay={0.3} className="mt-8 flex w-full flex-col items-center justify-center gap-4 xs:flex-row md:mt-10">
                <PillLink href="#buttons">Shop the menu</PillLink>
                <PillLink href="#buttons" variant="outline">
                  Request a custom cake
                </PillLink>
              </Reveal>
            </div>
          </section>

          <Block title="Logo: sizes sm, md, lg (light tone on dark); gilt; dark tone on paper; symbol alone">
            <div className="flex flex-col items-start gap-6">
              <Logo size="sm" />
              <Logo size="md" />
              <Logo size="lg" />
              <Logo size="lg" gilt />
              <Logo size="md" cakes={false} />
              <LogoLink size="md" className="rounded-full border border-hair-16 px-4" />
              <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-paper p-4">
                <Logo size="sm" tone="dark" />
                <Logo size="md" tone="dark" cakes />
                <Logo size="lg" tone="dark" />
              </div>
              <div className="flex flex-wrap items-end gap-4 text-fg">
                <BrandSymbol size={16} />
                <BrandSymbol size={24} />
                <BrandSymbol size={40} />
                <BrandSymbol size={64} />
                <span className="grid size-9 place-items-center rounded-full border border-hair-16">
                  <Monogram />
                </span>
              </div>
            </div>
          </Block>

          <Block title="Tag pill">
            <div className="flex flex-col items-start gap-3">
              <TagPill>Best sellers</TagPill>
              <TagPill>A longer tag that has to wrap on a narrow screen</TagPill>
            </div>
          </Block>

          <div className="container-site section-space">
            <SectionHeader
              id="preview-center"
              tag="Centre"
              title="Start with the best sellers"
              lead="Sample lead for a centred section header, with the action under it."
              action={
                <PillLink href="#buttons" variant="ghost">
                  See the full menu
                </PillLink>
              }
            />
          </div>
          <div className="container-site section-space">
            <SectionHeader
              id="preview-split"
              align="split"
              tag="Split"
              title="What you can order, and how soon"
              lead="Sample lead for a split header. From 1024px the action sits at the far right."
              action={
                <PillLink href="#buttons" variant="ghost">
                  Shop the full menu
                </PillLink>
              }
            />
          </div>
          <div className="container-site section-space">
            <SectionHeader
              id="preview-left"
              align="left"
              tag="Left, strong lead"
              title="Place an order in three steps"
              leadStrong
              lead="Sample strong lead: heavier and brighter than the usual one."
              action={
                <PillLink href="#buttons" variant="outline">
                  Start an order
                </PillLink>
              }
            />
          </div>
          <div className="container-site-narrow section-space">
            <GlowCard className="p-4 xs:p-6 lg:p-12">
              <SectionHeader
                id="preview-panel"
                align="left"
                size="panel"
                tag="Panel size"
                title="Order a cake made to your own design"
                lead="Sample lead inside a card, with the smaller panel heading."
              />
            </GlowCard>
          </div>

          <Block title="Pill buttons: gold, outline, ghost, paper; a 40-character label; disabled; full width">
            <div id="buttons" className="flex flex-col items-start gap-4">
              <div className="flex w-full flex-col flex-wrap gap-4 xs:flex-row">
                <PillLink href="#buttons">Shop the menu</PillLink>
                <PillLink href="#buttons" variant="outline">
                  Request a custom cake
                </PillLink>
                <PillLink href="#buttons" variant="ghost">
                  See the full menu
                </PillLink>
                <PillLink href="#buttons" variant="paper">
                  Cart
                </PillLink>
              </div>
              <div className="flex w-full flex-col flex-wrap gap-4 xs:flex-row">
                <PillLink href="#buttons">Request a custom cake for your celebration</PillLink>
                <PillLink href="#buttons" variant="outline" arrow>
                  Request a custom cake for your celebration
                </PillLink>
              </div>
              <div className="flex w-full flex-col flex-wrap gap-4 xs:flex-row">
                <PillButton>Button, gold</PillButton>
                <PillButton variant="ghost" arrow>
                  Button, ghost with arrow
                </PillButton>
                <PillButton disabled>Disabled</PillButton>
              </div>
              <PillButton variant="outline" full="always">
                Full width at every size
              </PillButton>
            </div>
          </Block>

          <Block title="Arrow disc: gold, outline, neutral at 44px and 24px; a host card (hover or focus the card)">
            <div className="flex flex-wrap items-center gap-4">
              <ArrowDisc tone="gold" />
              <ArrowDisc tone="outline" />
              <ArrowDisc tone="neutral" />
              <ArrowDisc tone="gold" size={24} />
              <ArrowDisc tone="outline" size={24} />
              <ArrowDisc tone="neutral" size={24} />
            </div>
            <GlowCard data-arrow-host glow="foot" className="mt-4 flex max-w-sm items-end justify-between gap-3 p-4 [--glow-o:0.4] hover:border-hair-gold hover:[--glow-o:1]">
              <a href="#buttons" className="text-card-title text-fg after:absolute after:inset-0 after:rounded-2xl">
                Sample host card
              </a>
              <ArrowDisc />
            </GlowCard>
          </Block>

          <Block title="GlowCard: each glow in each tone">
            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4">
              {TONES.flatMap((tone) =>
                GLOWS.map((glow) => (
                  <GlowCard key={`${tone}-${glow}`} glow={glow} tone={tone} className="flex min-h-40 flex-col justify-between p-6">
                    <p className="text-card-title text-fg">{glow}</p>
                    <p className="text-sm text-fg-60">tone: {tone}</p>
                  </GlowCard>
                )),
              )}
            </div>
          </Block>

          <Block title="Lozenge 4, 6, 8; gold dot 4, 6; fading rules">
            <div className="flex items-center gap-4">
              <Lozenge size={4} />
              <Lozenge size={6} />
              <Lozenge size={8} />
              <GoldDot size={4} />
              <GoldDot size={6} />
            </div>
            <div className="rule-fade mt-8" />
            <div className="rule-fade-start mt-8 max-w-sm" />
          </Block>

          <Block title="Type scale and gradient text">
            <div className="flex flex-col gap-6">
              <p className="text-hero text-fg">Hero heading</p>
              <p className="text-section text-fg">Section heading</p>
              <p className="text-panel text-fg">Panel heading</p>
              <p className="text-card-title text-fg">Card title</p>
              <p className="text-lead text-fg-60">Lead text at 60% white.</p>
              <p className="text-numeral text-foil-numeral">01 02 03 04</p>
              <p className="text-card-title text-fg">
                A card title whose last word runs into <span className="text-gilt">gold</span>
              </p>
              <p>
                <span className="block text-xs text-fg-60">From</span>
                <span className="price-figures text-foil break-anywhere text-[2rem] leading-[1.1]">₦1,250,000</span>
              </p>
              <p className="text-fg-80">Body text at 80% white, with a naira sign in running text: ₦25,000.</p>
              <p className="text-sm text-fg-60">Small text at 60% white.</p>
              <p className="text-sm text-fg-45">Fine print at 45% white (14px and above only).</p>
              <p className="text-fg-80">
                Semibold <span className="font-semibold">₦25,000 looks like this</span> and emphasis <em>keeps a slant</em>.
              </p>
            </div>
          </Block>

          {/* Beam with stars behind a header */}
          <section className="relative mt-24 overflow-clip" aria-labelledby="preview-beam">
            <Beam />
            <Parallax distance={-60} className="absolute inset-0">
              <StarField count={24} seed={3} glints={7} />
            </Parallax>
            {/* The tag sits 80px under the beam's top edge on a phone and at its foot on a wide screen, as in the template. */}
            <div className="container-site relative -mt-[170px] md:mt-0">
              <SectionHeader id="preview-beam" tag="Beam" title="One beam, above the first product row" lead="A trapezoid from 768px. Below that it is a full-width wash." />
              <p className="mt-10 text-center font-display text-2xl leading-[1.1] font-medium tracking-[-0.03em] text-fg">
                <BlurText text="Letter by letter, for small labels" unit="char" />
              </p>
            </div>
          </section>

          <Block title="Reveal (rises once when scrolled to) and RevealGroup (first four staggered)">
            <Reveal>
              <GlowCard glow="foot" className="p-6">
                <p className="text-fg">A single block reveal.</p>
              </GlowCard>
            </Reveal>
            <Reveal spring="snap" y={30} delay={0} className="mt-3">
              <GlowCard id="snap-sample" glow="foot" className="p-6">
                <p className="text-fg">The short rise: 30px on the 0.4s spring, for the closing card and the footer.</p>
              </GlowCard>
            </Reveal>
            <RevealGroup as="ol" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {["Choose", "Customise", "Pay securely", "Delivered or collected", "Fifth", "Sixth"].map((label, index) => (
                <RevealItem as="li" key={label}>
                  <GlowCard glow="foot" className="flex min-h-52 flex-col p-6">
                    <p className="text-lg text-fg-80 2xs:text-xl">{label}</p>
                    <p aria-hidden="true" className="text-numeral text-foil-numeral mt-6">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <p className="mt-auto pt-6 text-fg-80">Sample sentence.</p>
                  </GlowCard>
                </RevealItem>
              ))}
            </RevealGroup>
            <Reveal className="mt-3">
              {/* Taller than any screen: it must still appear (it is revealed when it crosses the middle of the screen). */}
              <GlowCard tone="flush" className="flex h-[300vh] items-start p-6">
                <p className="text-fg-60">A block taller than the screen still reveals.</p>
              </GlowCard>
            </Reveal>
          </Block>

          <Block title="CountUp: figures count from zero once, when scrolled to (stat cards)">
            <ul id="count-up" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {STAT_SAMPLE.map((stat) => (
                <GlowCard as="li" key={stat.label} glow="foot" className="flex min-h-[19.75rem] flex-col p-6">
                  <p className="text-lead text-fg-80">{stat.label}</p>
                  <p className="mt-6">
                    <CountUp value={stat.value} suffix={stat.suffix} className="text-numeral text-foil-numeral" />
                  </p>
                  <p className="mt-auto pt-6 text-fg-80">{stat.note}</p>
                </GlowCard>
              ))}
            </ul>
            <p className="mt-6 text-fg-80">
              In running text, with a prefix and decimals: <CountUp value={4.8} suffix=" of 5" className="price-figures text-fg" /> and{" "}
              <CountUp value={25000} prefix="₦" className="price-figures text-foil" />.
            </p>
          </Block>

          <section className="section-space" aria-labelledby="preview-ticker">
            <div className="container-site">
              <h2 id="preview-ticker" className="mb-6 font-display text-sm font-normal text-fg-60">
                Ticker: a full-width row of cards that drifts left. It pauses under the pointer and on keyboard focus, and can be dragged.
              </h2>
            </div>
            <Ticker label="Sample cards" speed={30} gap={10} className="py-1">
              {CARD_SAMPLE.map((name, index) => (
                <GlowCard key={name} className="flex h-80 w-[min(21.625rem,80vw)] flex-col justify-end p-6">
                  <a href="#buttons" className="text-card-title text-fg after:absolute after:inset-0 after:rounded-2xl">
                    {name}
                  </a>
                  <p className="mt-3 text-fg-80">Sample sentence, card {index + 1} of 5.</p>
                </GlowCard>
              ))}
            </Ticker>
            <div className="container-site mt-16">
              <p className="mb-6 font-display text-sm font-normal text-fg-60">Ticker with faded ends and a gap that changes with the screen width (34px, 84px from 768px), drifting right.</p>
            </div>
            <Ticker label="Sample tiles" speed={24} direction="right" fade className="py-2 [--ticker-gap:34px] md:[--ticker-gap:84px]">
              {TILE_SAMPLE.map((name) => (
                <a key={name} href="#buttons" className="flex w-[6.875rem] flex-col items-center gap-3 rounded-2xl text-center text-sm text-fg-80">
                  <span aria-hidden="true" className="card-noir glow-foot block size-[6.875rem] rounded-[1.6875rem] border-hair-gold-soft" />
                  {name}
                </a>
              ))}
            </Ticker>
          </section>

          <Block title="SmoothScroll: the wheel over the page glides; over the box, the text area or the select below it scrolls only them">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div id="inner-scroll" tabIndex={0} role="region" aria-label="Sample scrolling box" className="h-64 overflow-y-auto rounded-2xl border border-hair-16 bg-noir-sunken p-4">
                {Array.from({ length: 40 }, (_, index) => (
                  <p key={index} className="py-1 text-fg-60">
                    Sample line {index + 1} inside a box that scrolls by itself.
                  </p>
                ))}
              </div>
              <div className="flex flex-col gap-4">
                <label className="flex flex-col gap-2 text-sm text-fg-60">
                  Sample text area
                  <textarea
                    id="inner-textarea"
                    rows={4}
                    defaultValue={Array.from({ length: 14 }, (_, index) => `Sample line ${index + 1}`).join("\n")}
                    className="rounded-xl border border-hair-35 bg-noir-sunken p-3 text-fg"
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <a href="#buttons" className="inline-flex min-h-11 items-center text-fg-60 underline underline-offset-4 hover:text-gold-bright">
                    Jump to the buttons
                  </a>
                  <a href="#main" className="inline-flex min-h-11 items-center text-fg-60 underline underline-offset-4 hover:text-gold-bright">
                    Jump to the top
                  </a>
                </div>
              </div>
            </div>
          </Block>

          <Block title="FAQ rows">
            <div className="max-w-[642px]">
              <FaqRows items={FAQ_SAMPLE} defaultOpenId="sample-1" />
            </div>
          </Block>

          <Block title="Closing card: curtain bands, grain, twinkling stars and glints. Panel background. Navigation glass">
            <div className="closing-bg grain relative overflow-clip rounded-2xl border border-hair-12 px-4 py-11 text-center md:px-8">
              <StarField count={18} seed={11} twinkle glints={9} />
              <div className="relative flex flex-col items-center">
                <BlurText as="h2" text="Order for the date you have in mind" className="text-section max-w-[45rem] text-fg" />
                <p className="text-lead mt-6 max-w-[45rem] leading-tight font-medium text-fg-80 md:mt-10">Sample strong lead for the closing card, in the heavier style.</p>
                <div className="mt-10 flex w-full justify-center md:mt-15">
                  <PillLink href="#buttons">Shop the menu</PillLink>
                </div>
                <p className="mt-8 text-sm text-fg-60">Sample line of small print under the button.</p>
              </div>
            </div>
            <div className="panel-bg relative mt-6 overflow-clip rounded-2xl border border-hair-12 p-4 xs:p-6 lg:p-12">
              {/* The text is in the left column here, so the glints keep to the right of it. */}
              <StarField count={10} seed={5} glints={4} clear={[0, 0, 62, 100]} />
              <div className="relative grid gap-6 lg:grid-cols-[1fr_20rem] lg:gap-12">
                <div className="lg:py-16">
                  <h3 className="text-panel">
                    <span className="block text-fg">Order a cake</span> <span className="block text-fg-60">made to your own design</span>
                  </h3>
                  <p className="mt-6 max-w-[24rem] text-fg-80">Sample body text for the panel, at 80% white.</p>
                </div>
                <div className="flex flex-col gap-2.5">
                  {["Send your idea", "Get a quotation"].map((step) => (
                    <div key={step} className="rounded-lg border border-hair-05 bg-noir-sunken bg-[radial-gradient(60%_60%_at_0%_0%,rgb(var(--glow)/0.3),transparent_70%)] p-5">
                      <GoldDot />
                      <div className="rule-fade-start mt-9 max-w-[15rem]" />
                      <p className="mt-6 font-display text-2xl leading-[1.1] font-medium tracking-[-0.03em] text-fg">{step}</p>
                      <p className="mt-4 text-fg-80">Sample sentence for this step.</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="hero-bg relative mt-6 overflow-clip rounded-2xl p-4">
              <HeroOrb />
              <div className="nav-glass relative flex min-h-[var(--nav-pill)] items-center justify-between gap-2 rounded-full px-4">
                <Logo size="md" />
                <span className="flex gap-6 text-fg-60 max-lg:hidden">
                  <span>Shop</span>
                  <span>Cakes</span>
                  <span>Small chops</span>
                  <span>Drinks</span>
                </span>
                <span className="btn btn-paper px-6">Cart</span>
              </div>
            </div>
          </Block>

          <Block title="Older primitives under the noir remap (untouched code turns dark)">
            <div className="flex flex-col items-start gap-4">
              <div className="flex flex-wrap gap-3">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="soft">Soft</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Destructive</Button>
                <Button disabled>Disabled</Button>
              </div>
              <div className="w-full max-w-sm rounded-card border border-line bg-white p-5 text-espresso shadow-card">
                <p className="text-eyebrow text-champagne-ink">Old eyebrow</p>
                <p className="text-h3 mt-2">Old card heading</p>
                <p className="mt-2 text-cocoa">Old body text in cocoa.</p>
                <p className="mt-1 text-sm text-muted">Old muted text.</p>
                <p className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-full bg-success-soft px-3 py-1 text-success">Success</span>
                  <span className="rounded-full bg-warning-soft px-3 py-1 text-warning">Warning</span>
                  <span className="rounded-full bg-danger-soft px-3 py-1 text-danger">Danger</span>
                  <span className="rounded-full bg-info-soft px-3 py-1 text-info">Info</span>
                </p>
              </div>
            </div>
          </Block>
        </main>
      </MotionRoot>
    </div>
  );
}
