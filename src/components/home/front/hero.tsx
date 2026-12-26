import Link from "next/link";
import { cn } from "@/lib/utils";
import { CategoryGlyph } from "@/components/brand/logo";
import { HeroFan } from "@/components/home/front/hero-fan";
import { HeroFilm } from "@/components/home/front/hero-film";
import type { HeroProps } from "@/components/home/front/types";
import { BlurText, GlowEnter, Reveal } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { PillLink } from "@/components/noir/pill-button";
import { GoldDot, Lozenge } from "@/components/noir/surface";

/**
 * Slot 1 of the home page: the hero. One centred column (badge, h1, lead, two buttons), then the
 * carousel of product photographs across the full width with its buttons, then the strip of
 * category links. Behind it, back to
 * front: the page colour, the film of a baker at work, the centre glow, the curtain streaks, the orb
 * at the top left (softened, so the film shows through it), the stars.
 *
 * The section slides up under the floating navigation (which takes `--nav-h` of height in the
 * layout), so the orb glows through the bar as it does in the template.
 *
 * The text is in the server's HTML and its blur-in is CSS, so the h1 paints before any script.
 * Its two parts are inline with a real line break between them, so the heading is one block of text.
 *
 * The backdrop is drawn here, with numbers read from the template's captures at 1440px and 390px.
 * The glow and the orb keep their size in pixels on a phone, as the template's do.
 *
 * The orb is one disc of deep amber gold (the template's orange turned to gold at the same depth,
 * so a white heading over it on a phone keeps a contrast of 3:1 or more). Its light comes from a
 * point above the top left: the disc fades out in a circle around that point, and the three rings
 * darken it a little near the light and more where it fades, which is what makes them soft.
 *
 * One thing differs from the template on purpose, for contrast: below 1024px the badge's glass is
 * dark where the template's is light, because its small text sits on the brightest part of the orb.
 */

const HERO_CSS = `
@keyframes hero-badge-open{from{grid-template-columns:0fr}to{grid-template-columns:1fr}}
@keyframes hero-badge-label{from{opacity:0}to{opacity:1}}
.home-hero-glow{--c:226 146 20;left:calc(51% - 600px);top:100px;width:1200px;height:800px;background:radial-gradient(closest-side,rgb(var(--c)/.25) 0%,rgb(var(--c)/.243) 20%,rgb(var(--c)/.212) 33%,rgb(var(--c)/.14) 50%,rgb(var(--c)/.105) 60%,rgb(var(--c)/.07) 70%,rgb(var(--c)/.036) 85%,rgb(var(--c)/0) 100%)}
.home-hero-streaks{background:repeating-linear-gradient(90deg,rgb(255 255 255/.01) 0 11px,transparent 11px 29px,rgb(255 255 255/.006) 29px 43px,transparent 43px 71px),repeating-linear-gradient(90deg,transparent 0 53px,rgb(0 0 0/.1) 53px 67px,transparent 67px 109px,rgb(0 0 0/.06) 109px 154px)}
.home-hero-orb{--d:min(770px,197.4vw);--lit:circle calc(var(--d)*.585) at 52.86% 11.4%;left:calc(9vw - var(--d)/2);top:calc(var(--d)*-.1753);width:var(--d);height:var(--d);border-radius:50%;
background:radial-gradient(closest-side,rgb(10 7 3/0) 0 98%,rgb(10 7 3/.5) 98.3% 100%),linear-gradient(90deg,#cc840a 0%,#cc840a 44%,#cd8008 59%,#ca7906 67%,#c47005 75%,#ba6204 90%);
-webkit-mask-image:radial-gradient(var(--lit),#000 0 42.2%,rgb(0 0 0/.94) 51.6%,rgb(0 0 0/.86) 58.2%,rgb(0 0 0/.72) 64.9%,rgb(0 0 0/.53) 71.6%,rgb(0 0 0/.36) 78.2%,rgb(0 0 0/.19) 84.9%,rgb(0 0 0/.08) 91.6%,transparent 100%);
mask-image:radial-gradient(var(--lit),#000 0 42.2%,rgb(0 0 0/.94) 51.6%,rgb(0 0 0/.86) 58.2%,rgb(0 0 0/.72) 64.9%,rgb(0 0 0/.53) 71.6%,rgb(0 0 0/.36) 78.2%,rgb(0 0 0/.19) 84.9%,rgb(0 0 0/.08) 91.6%,transparent 100%)}
.home-hero-orb>i{position:absolute;inset:0;border-radius:50%;-webkit-mask-image:radial-gradient(var(--lit),var(--ring));mask-image:radial-gradient(var(--lit),var(--ring))}
.home-hero-orb>i:nth-child(1){--ring:rgb(0 0 0/.04) 0 51%,rgb(0 0 0/.1) 84%;background:radial-gradient(closest-side,transparent 0 55.4%,#0a0703 55.8%)}
.home-hero-orb>i:nth-child(2){--ring:rgb(0 0 0/.02) 0 40%,rgb(0 0 0/.17) 69%;background:radial-gradient(closest-side,transparent 0 72.5%,#0a0703 72.9%)}
.home-hero-orb>i:nth-child(3){--ring:rgb(0 0 0/.15) 0 48%,rgb(0 0 0/.23) 57%,rgb(0 0 0/.46) 73%,rgb(0 0 0/.5) 80%;background:radial-gradient(closest-side,transparent 0 84%,#0a0703 84.4%)}
.home-hero-film{height:47.5rem}
.home-hero-frame{position:absolute;top:0;left:0;width:100%;max-width:none;height:100%;object-fit:cover;object-position:50% 100%}
.home-hero-scrim{background:linear-gradient(180deg,rgb(10 7 3/.45) 0,rgb(16 10 3/.76) 24%,rgb(16 10 3/.78) 68%,rgb(10 7 3/.3) 84%,#0a0703 100%)}
.home-hero-film~div .home-hero-orb{opacity:.45}
.home-hero-film~div .home-hero-streaks{-webkit-mask-image:linear-gradient(180deg,transparent 30rem,#000 48rem);mask-image:linear-gradient(180deg,transparent 30rem,#000 48rem)}
@media (min-width:50.625rem){
.home-hero-film{height:60rem}
.home-hero-frame{left:auto;top:clamp(-5rem,11.25rem - 12.5vw,0rem);right:min(0px,22vw - 17rem);width:clamp(38rem,20rem + 23vw,43rem);height:auto;aspect-ratio:25/27;-webkit-mask-image:linear-gradient(180deg,#000 66%,transparent 98%);mask-image:linear-gradient(180deg,#000 66%,transparent 98%)}
.home-hero-scrim{background:linear-gradient(180deg,rgb(10 7 3/.5) 0,rgb(10 7 3/0) 9rem),radial-gradient(30rem 16rem at 50% 23rem,rgb(10 7 3/.72) 0,rgb(10 7 3/.66) 60%,rgb(10 7 3/0) 100%)}
.home-hero-film~div .home-hero-orb{opacity:1}
.home-hero-film~div .home-hero-streaks{-webkit-mask-image:linear-gradient(90deg,#000 45%,transparent 66%);mask-image:linear-gradient(90deg,#000 45%,transparent 66%)}
}
@media (min-width:125rem){
.home-hero-frame{right:calc(50vw - 60rem);-webkit-mask-image:linear-gradient(180deg,#000 66%,transparent 98%),linear-gradient(270deg,transparent 0,#000 12%);mask-image:linear-gradient(180deg,#000 66%,transparent 98%),linear-gradient(270deg,transparent 0,#000 12%);-webkit-mask-composite:source-in;mask-composite:intersect}
}
`;

/** A longer badge is shown open and may wrap: on one line it would not fit a phone. */
const BADGE_OPENS_UP_TO = 30;

export function Hero({ badge, heading, accent, lead, primary, secondary, fan, strip }: HeroProps) {
  const badgeOpens = badge.length <= BADGE_OPENS_UP_TO;
  const headingWords = heading.split(" ").filter(Boolean).length;

  return (
    <section id="hero" aria-labelledby="hero-heading" className="relative -mt-(--nav-h) overflow-clip bg-noir pb-14 md:pb-20">
      <style href="home-hero" precedence="default">
        {HERO_CSS}
      </style>

      {/* With no photographs there is no pause button, so the film then plays once and stops. */}
      <HeroFilm repeat={fan.length >= 3} />

      {/* The two glows drift in from the top left as the page opens, the centre one a moment after the orb. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <GlowEnter delay={0.1} className="absolute inset-x-0 top-0">
          <div className="home-hero-glow absolute" />
        </GlowEnter>
        <div className="home-hero-streaks absolute inset-0" />
        <GlowEnter className="absolute inset-x-0 top-0">
          {/* The three children are the rings: each darkens the disc outside its radius, a little near the light and more as it fades. */}
          <div className="home-hero-orb absolute">
            <i />
            <i />
            <i />
          </div>
        </GlowEnter>
      </div>
      <StarField count={50} seed={7} twinkle />
      <StarField count={24} seed={21} twinkle />

      {/* The badge sits 48px under the navigation on a phone and 92px under it on a wide screen. */}
      <div className="container-site relative flex flex-col items-center pt-[calc(var(--nav-top)+var(--nav-pill)+clamp(3rem,1.98rem+4.19vw,5.75rem))] text-center">
        {badge ? (
          <p className="inline-flex min-h-[2.125rem] max-w-full items-center rounded-full border border-hair-16 bg-noir/45 px-3 py-[5px] text-sm leading-[1.4] text-fg backdrop-blur-[25px] 2xs:text-base 2xs:leading-[1.4] lg:bg-fg/6">
            <span className="grid h-5 w-3.5 shrink-0 place-items-center">
              <GoldDot />
            </span>
            {badgeOpens ? (
              <span data-badge-track="" className="grid min-w-0 min-[22.5rem]:[animation:hero-badge-open_0.4s_var(--ease-spring)_0.2s_both]">
                <span data-badge-label="" className="min-w-0 overflow-hidden break-anywhere min-[22.5rem]:[animation:hero-badge-label_0.3s_linear_0.35s_both] min-[22.5rem]:whitespace-nowrap">
                  {/* The gap to the dot is inside the clipped part, so the closed capsule is the dot alone. */}
                  <span className="pl-2">{badge}</span>
                </span>
              </span>
            ) : (
              <span className="min-w-0 pl-2 break-anywhere">{badge}</span>
            )}
          </p>
        ) : null}

        <h1 id="hero-heading" className="mt-8 max-w-[58rem] text-hero text-fg md:mt-10">
          <BlurText text={heading} mode="load" delay={0.15} />
          {accent ? (
            <>
              {" "}
              <br className="max-sm:hidden" />
              <BlurText text={accent} mode="load" delay={0.15 + headingWords * 0.05} />
            </>
          ) : null}
        </h1>

        <BlurText as="p" mode="load" delay={0.45} text={lead} className="mt-10 max-w-[42.125rem] text-lead text-fg-80" />

        <Reveal onLoad delay={0.3} className="mt-10 flex w-full flex-col items-center justify-center gap-4 xs:flex-row">
          <PillLink href={primary.href}>{primary.label}</PillLink>
          <PillLink href={secondary.href} variant="outline">
            {secondary.label}
          </PillLink>
        </Reveal>
      </div>

      {/* The carousel's middle panel starts 114px under the buttons (less below 390px); its own buttons and then the strip follow. */}
      {fan.length >= 3 ? (
        <Reveal onLoad delay={0.3} className="relative mt-[min(7.125rem,29.23vw)]">
          <HeroFan photos={fan} />
        </Reveal>
      ) : null}

      {strip.length > 0 ? (
        <Reveal onLoad delay={0.3} className={cn("container-site relative flex justify-center", fan.length >= 3 ? "mt-6" : "mt-16")}>
          <ul
            aria-label="Parts of the menu"
            className={cn(
              "flex flex-col items-stretch rounded-2xl border border-hair-warm bg-noir-raised px-6 py-1.5",
              "bg-[image:radial-gradient(70%_130%_at_50%_100%,rgb(var(--glow)/0.2),transparent_72%)]",
              "md:flex-row md:items-center md:gap-[1.125rem] md:rounded-full md:py-[3px]",
            )}
          >
            {strip.map((category, index) => (
              <li key={category.id} className="flex items-center justify-center md:gap-[1.125rem]">
                {index > 0 ? <Lozenge size={8} className="max-md:hidden" /> : null}
                <Link href={category.href} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full text-fg-80 transition-colors hover:text-fg max-md:w-full">
                  <CategoryGlyph glyph={category.glyph} className="shrink-0" />
                  <span className="min-w-0 break-anywhere">{category.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      ) : null}
    </section>
  );
}
