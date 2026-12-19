import { ArrowRight, ArrowUpRight, Baby, Briefcase, Cake, Gem, Gift, Heart, LayoutGrid, Leaf, MapPin, ShieldCheck, Star, Truck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { MediaImage, ProductCardData } from "@/modules/catalog/types";
import type { HomeContent, HomeSection } from "@/modules/content/types";
import type { StoreRating } from "@/modules/reviews";
import { MediaImg } from "@/components/brand/media-image";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { Enter, HeroDrift, LineReveal, Reveal, RevealGroup, RevealItem, SlowSpin } from "@/components/motion/reveal";
import { MiniCard, ShopCard } from "@/components/product/shop-card";

/**
 * The storefront home page, laid out to the design the business chose (December 2026) and
 * coloured from the logo: hero, promise strip, best sellers, trending, occasions, newsletter.
 *
 * The rule for colour: gold appears as text only on black, where it reads as gold (the hero,
 * like the logo itself). On light surfaces type is black and gold is kept to hairlines.
 * Copy comes from the home page content that staff edit; figures come from the database and
 * are left out while there are none.
 */

const eyebrow = "inline-flex items-center gap-3 text-[0.6875rem] font-medium uppercase tracking-[0.28em]";

// ─────────────────────────────── Hero ───────────────────────────────

export function LandingHero({ hero, rating, sameDayLabel }: { hero: HomeContent["hero"]; rating: StoreRating; sameDayLabel: string | null }) {
  return (
    // Black, continuing from the navigation bar above it, so the two read as one masthead.
    <section aria-labelledby="hero-heading" className="on-dark relative isolate overflow-hidden bg-deep text-ivory">
      {/* The oval of the logo, drawn large and faint behind the headline. */}
      <svg aria-hidden viewBox="0 0 600 420" className="pointer-events-none absolute -left-56 top-1/2 -z-10 hidden w-[58rem] -translate-y-1/2 -rotate-[16deg] text-champagne/[0.14] lg:block">
        <ellipse cx="300" cy="210" rx="297" ry="207" fill="none" stroke="currentColor" strokeWidth="0.8" />
        <ellipse cx="300" cy="210" rx="283" ry="195" fill="none" stroke="currentColor" strokeWidth="0.5" />
      </svg>

      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-12 pb-28 pt-10 sm:pb-32 sm:pt-14 lg:min-h-[43rem] lg:grid-cols-2 lg:gap-8 lg:pb-40 lg:pt-10">
        <div className="relative z-10 flex max-w-[38rem] flex-col items-start">
          {hero.eyebrow ? (
            <Enter delay={0.05}>
              <p className={cn(eyebrow, "text-champagne")}>
                <span aria-hidden className="h-px w-8 bg-champagne/70 sm:w-12" />
                {hero.eyebrow}
              </p>
            </Enter>
          ) : null}
          <h1 id="hero-heading" className="mt-6 text-[clamp(2.125rem,1.35rem+3vw,3.5rem)] font-medium leading-[1.04] tracking-[-0.04em] sm:mt-7">
            <LineReveal
              onLoad
              delay={0.15}
              lines={[
                hero.heading,
                ...(hero.headingAccent
                  ? [
                      <span key="accent" className="text-champagne">
                        {hero.headingAccent}
                      </span>,
                    ]
                  : []),
              ]}
            />
          </h1>
          {hero.body ? (
            <Enter delay={0.45}>
              <p className="mt-7 max-w-[40ch] text-[0.9375rem] leading-[1.8] text-ivory/70 sm:text-base sm:leading-[1.8]">{hero.body}</p>
            </Enter>
          ) : null}
          <Enter delay={0.6} className="mt-10 flex w-full flex-col gap-3 xs:w-auto xs:flex-row">
            {hero.primaryCtaLabel ? (
              <Link
                href={hero.primaryCtaHref || "/shop"}
                className="group/cta inline-flex min-h-14 items-center justify-center gap-3.5 rounded-full bg-champagne py-1.5 pl-6 pr-1.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-deep transition-colors duration-300 hover:bg-ivory 2xs:pl-8"
              >
                {hero.primaryCtaLabel}
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-deep text-champagne">
                  <ArrowUpRight className="size-4 transition-transform duration-500 ease-[var(--ease-expo)] group-hover/cta:rotate-45" />
                </span>
              </Link>
            ) : null}
            {hero.secondaryCtaLabel ? (
              <Link
                href={hero.secondaryCtaHref || "/custom-order"}
                className="inline-flex min-h-14 items-center justify-center rounded-full border border-ivory/25 px-5 py-2 text-center text-xs font-semibold uppercase tracking-[0.16em] text-ivory transition-colors duration-300 hover:border-champagne hover:text-champagne 2xs:px-8"
              >
                {hero.secondaryCtaLabel}
              </Link>
            ) : null}
          </Enter>
          {rating.count > 0 ? (
            <Enter delay={0.75} className="mt-10 flex items-center gap-3.5 border-t border-ivory/10 pt-6">
              {rating.recentNames.length ? (
                <span aria-hidden className="flex -space-x-2.5">
                  {rating.recentNames.map((name) => (
                    <span key={name} className="grid size-10 place-items-center rounded-full bg-champagne text-sm font-semibold text-deep ring-2 ring-deep">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  ))}
                </span>
              ) : null}
              <span className="flex flex-col gap-1 text-xs text-ivory/70 sm:text-[0.8125rem]">
                <span className="font-medium text-ivory">Loved by our customers</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <span aria-hidden className="inline-flex gap-0.5 text-champagne">
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star key={index} className={cn("size-3.5", index < Math.round(rating.average) ? "fill-current" : "opacity-30")} />
                    ))}
                  </span>
                  <span>
                    {rating.average.toFixed(1)} ({rating.count.toLocaleString("en-NG")} {rating.count === 1 ? "review" : "reviews"})
                  </span>
                </span>
              </span>
            </Enter>
          ) : null}
        </div>

        {hero.image ? (
          // Below 1024px a framed photo under the text; from 1024px it fills the right half of
          // the hero, top to bottom, and dissolves into the black on its left edge.
          <div className="relative lg:absolute lg:inset-y-0 lg:right-0 lg:w-[54%]">
            <HeroDrift className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-ivory/10 lg:absolute lg:inset-0 lg:aspect-auto lg:rounded-none lg:ring-0 lg:[mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.4)_24%,black_60%)]">
              <MediaImg image={hero.image} fill priority sizes="(min-width: 1024px) 54vw, 94vw" />
            </HeroDrift>
            {sameDayLabel ? <SameDayBadge className="absolute -bottom-7 right-4 sm:bottom-8 sm:right-8 lg:bottom-auto lg:left-[18%] lg:right-auto lg:top-[58%]" /> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** A gold seal with "SAME DAY · DELIVERY ·" turning around a delivery van. */
function SameDayBadge({ className }: { className?: string }) {
  return (
    <div className={cn("grid size-24 place-items-center rounded-full bg-champagne text-deep shadow-overlay sm:size-28", className)}>
      <SlowSpin className="col-start-1 row-start-1 size-full">
        <svg viewBox="0 0 100 100" aria-hidden className="size-full">
          <defs>
            <path id="same-day-ring" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
          </defs>
          <text className="fill-deep text-[9.5px] font-semibold uppercase tracking-[0.34em]">
            <textPath href="#same-day-ring">Same day · Delivery ·</textPath>
          </text>
        </svg>
      </SlowSpin>
      <span className="col-start-1 row-start-1 grid size-11 place-items-center rounded-full border border-deep/30">
        <Truck aria-hidden className="size-5" strokeWidth={1.5} />
      </span>
      <span className="sr-only">Same day delivery</span>
    </div>
  );
}

// ─────────────────────────────── Promise strip ───────────────────────────────

type Promise_ = { icon: LucideIcon; title: string; body: string };

export function PromiseStrip({ sameDayLabel }: { sameDayLabel: string | null }) {
  const items: Promise_[] = [
    sameDayLabel ? { icon: Truck, title: "Same day delivery", body: sameDayLabel } : { icon: MapPin, title: "Delivery and pickup", body: "On the day you choose" },
    { icon: Leaf, title: "Fresh ingredients", body: "Baked from scratch" },
    { icon: ShieldCheck, title: "Secure payment", body: "Paid safely with Paystack" },
    { icon: Gift, title: "Beautiful packaging", body: "Boxed with care" },
  ];
  return (
    <div className="container-page relative z-10 -mt-14 sm:-mt-16">
      <Reveal y={24}>
        <ul className="grid grid-cols-1 gap-y-5 rounded-2xl bg-white px-5 py-6 shadow-overlay sm:grid-cols-2 sm:gap-x-6 sm:px-7 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-line lg:px-2 lg:py-8">
          {items.map((item) => (
            <li key={item.title} className="flex items-center gap-4 lg:justify-center lg:px-6">
              <item.icon aria-hidden className="size-7 shrink-0 text-champagne" strokeWidth={1.25} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{item.title}</span>
                <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">{item.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}

// ─────────────────────────────── Product rows ───────────────────────────────

function SectionBar({ id, kicker, title, href }: { id: string; kicker: string; title: string; href: string }) {
  return (
    <Reveal y={24} className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <p className={cn(eyebrow, "text-ink-soft")}>
          <span aria-hidden className="h-px w-8 bg-champagne" />
          {kicker}
        </p>
        <h2 id={id} className="mt-3 text-[clamp(1.625rem,1.3rem+1.5vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.035em] text-ink">
          {title}
        </h2>
      </div>
      <Link href={href} className="group/all inline-flex min-h-11 shrink-0 items-center gap-2 border-b border-ink/20 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink transition-colors hover:border-champagne">
        View all
        <ArrowRight aria-hidden className="size-3.5 transition-transform duration-300 group-hover/all:translate-x-1" />
      </Link>
    </Reveal>
  );
}

export function BestSellers({ products }: { products: ProductCardData[] }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="best-sellers" className="container-page pt-20 sm:pt-24 lg:pt-28">
      <SectionBar id="best-sellers" kicker="Most ordered" title="Best sellers" href="/shop?sort=popular" />
      <RevealGroup className="mt-8 grid grid-cols-1 gap-x-5 gap-y-8 xs:grid-cols-2 sm:mt-10 lg:grid-cols-4">
        {products.map((product, index) => (
          <RevealItem key={product.id}>
            <ShopCard product={product} priority={index < 2} />
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

export function TrendingNow({ products }: { products: ProductCardData[] }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="trending-now" className="container-page pt-20 sm:pt-24 lg:pt-28">
      <SectionBar id="trending-now" kicker="This week" title="Trending now" href="/shop?sort=newest" />
      <RevealGroup className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:mt-10 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5">
        {products.map((product) => (
          <RevealItem key={product.id}>
            <MiniCard product={product} sizes="(min-width: 1400px) 240px, (min-width: 1024px) 18vw, (min-width: 640px) 30vw, 46vw" />
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

// ─────────────────────────────── Occasions ───────────────────────────────

/** Each occasion opens the custom-cake form with that event already chosen. */
const OCCASIONS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Birthday", href: "/custom-order?event=birthday", icon: Cake },
  { label: "Anniversary", href: "/custom-order?event=anniversary", icon: Heart },
  { label: "Wedding", href: "/custom-order?event=wedding", icon: Gem },
  { label: "Baby shower", href: "/custom-order?event=baby_shower", icon: Baby },
  { label: "Corporate", href: "/custom-order?event=corporate", icon: Briefcase },
  { label: "All occasions", href: "/custom-order", icon: LayoutGrid },
];

export function Occasions() {
  return (
    <section aria-labelledby="occasions" className="container-page pt-20 sm:pt-24 lg:pt-28">
      <Reveal y={24} className="flex flex-col items-center text-center">
        <p className={cn(eyebrow, "text-ink-soft")}>
          <span aria-hidden className="h-px w-8 bg-champagne" />
          Made to order
          <span aria-hidden className="h-px w-8 bg-champagne" />
        </p>
        <h2 id="occasions" className="mt-3 text-[clamp(1.625rem,1.3rem+1.5vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.035em] text-ink">
          A cake for every occasion
        </h2>
      </Reveal>
      {/* One ruled row of six: hairlines between the cells, none around the outside. */}
      <RevealGroup as="ul" className="mt-8 grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-line gap-px xs:grid-cols-3 sm:mt-10 lg:grid-cols-6">
        {OCCASIONS.map((occasion) => (
          <RevealItem as="li" key={occasion.label} className="bg-white">
            <Link href={occasion.href} className="group/occ flex h-full flex-col items-center gap-4 px-3 py-8 text-center -outline-offset-2 transition-colors duration-500 ease-[var(--ease-expo)] hover:bg-deep sm:py-10">
              <occasion.icon aria-hidden className="size-8 text-champagne transition-transform duration-500 ease-[var(--ease-expo)] group-hover/occ:-translate-y-1" strokeWidth={1.15} />
              <span className="text-[0.8125rem] font-medium tracking-[0.01em] text-ink transition-colors duration-500 group-hover/occ:text-ivory">{occasion.label}</span>
            </Link>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

// ─────────────────────────────── Newsletter ───────────────────────────────

export function NewsletterBand({ section, images }: { section: HomeSection | undefined; images: { left: MediaImage; right: MediaImage } }) {
  if (!section) return null;
  return (
    <section aria-labelledby="newsletter" className="mt-20 overflow-hidden bg-gold-soft sm:mt-24 lg:mt-28">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-8 py-14 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] lg:gap-12 lg:py-14">
        <Reveal className="hidden lg:block">
          <div className="relative size-36 overflow-hidden rounded-full ring-1 ring-champagne ring-offset-[6px] ring-offset-gold-soft">
            <MediaImg image={section.image ?? images.left} fill sizes="144px" alt="" />
          </div>
        </Reveal>
        <Reveal delay={0.05}>
          <p className={cn(eyebrow, "text-ink-soft")}>
            <span aria-hidden className="h-px w-8 bg-champagne" />
            {section.eyebrow || "Stay sweet"}
          </p>
          <h2 id="newsletter" className="mt-3 text-[clamp(1.5rem,1.2rem+1.3vw,2.125rem)] font-medium leading-[1.12] tracking-[-0.035em] text-ink">
            {section.heading}
          </h2>
          {section.body ? <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-ink-soft">{section.body}</p> : null}
        </Reveal>
        <Reveal delay={0.12} className="w-full">
          <NewsletterForm source="home" tone="band" />
        </Reveal>
        <Reveal delay={0.18} className="hidden xl:block">
          <div className="relative size-36 overflow-hidden rounded-full ring-1 ring-champagne ring-offset-[6px] ring-offset-gold-soft">
            <MediaImg image={images.right} fill sizes="144px" alt="" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
