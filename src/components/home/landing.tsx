import { ArrowRight, Baby, BadgeCheck, Briefcase, Cake, Flame, Gem, Gift, Headphones, Heart, LayoutGrid, Leaf, MapPin, ShieldCheck, Star, Truck, type LucideIcon } from "lucide-react";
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
 * The storefront home page, laid out to the design the business chose (December 2026) in the
 * black and gold of the logo: hero, promise strip, best sellers, trending, occasions, newsletter
 * and a closing trust strip.
 * Copy comes from the home page content that staff edit; figures come from the database and
 * are left out while there are none.
 */

// ─────────────────────────────── Hero ───────────────────────────────

export function LandingHero({ hero, rating, sameDayLabel }: { hero: HomeContent["hero"]; rating: StoreRating; sameDayLabel: string | null }) {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-gold-tint lg:min-h-[40rem]">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-10 pb-24 pt-10 sm:pb-28 sm:pt-14 lg:min-h-[40rem] lg:grid-cols-2 lg:gap-8 lg:pb-32 lg:pt-16">
        <div className="relative z-10 flex max-w-[36rem] flex-col items-start">
          {hero.eyebrow ? (
            <Enter delay={0.05}>
              <p className="inline-flex items-center gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.22em] text-champagne-ink sm:text-xs">
                <span aria-hidden className="h-px w-8 bg-champagne sm:w-10" />
                {hero.eyebrow}
              </p>
            </Enter>
          ) : null}
          <h1 id="hero-heading" className="mt-5 text-[clamp(2rem,1.3rem+3vw,3.375rem)] font-medium leading-[1.06] tracking-[-0.035em] text-ink sm:mt-6">
            <LineReveal
              onLoad
              delay={0.15}
              lines={[
                hero.heading,
                ...(hero.headingAccent
                  ? [
                      <span key="accent" className="text-champagne-ink">
                        {hero.headingAccent}
                      </span>,
                    ]
                  : []),
              ]}
            />
          </h1>
          {hero.body ? (
            <Enter delay={0.45}>
              <p className="mt-6 max-w-[42ch] text-[0.9375rem] leading-[1.75] text-ink-soft sm:text-base sm:leading-[1.75]">{hero.body}</p>
            </Enter>
          ) : null}
          <Enter delay={0.6} className="mt-9 flex w-full flex-col gap-3 xs:w-auto xs:flex-row">
            {hero.primaryCtaLabel ? (
              <Link
                href={hero.primaryCtaHref || "/shop"}
                className="group/cta inline-flex min-h-[3.25rem] items-center justify-center gap-3 rounded-full bg-deep py-1.5 pl-6 pr-1.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-ink 2xs:pl-7"
              >
                {hero.primaryCtaLabel}
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-champagne text-deep transition-transform duration-500 ease-[var(--ease-expo)] group-hover/cta:translate-x-0.5 group-hover/cta:-rotate-45">
                  <ArrowRight className="size-4" />
                </span>
              </Link>
            ) : null}
            {hero.secondaryCtaLabel ? (
              <Link
                href={hero.secondaryCtaHref || "/custom-order"}
                className="inline-flex min-h-[3.25rem] items-center justify-center rounded-full border border-ink/25 px-5 py-2 text-center text-xs font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-ivory 2xs:px-7"
              >
                {hero.secondaryCtaLabel}
              </Link>
            ) : null}
          </Enter>
          {rating.count > 0 ? (
            <Enter delay={0.75} className="mt-8 flex items-center gap-3">
              {rating.recentNames.length ? (
                <span aria-hidden className="flex -space-x-2.5">
                  {rating.recentNames.map((name) => (
                    <span key={name} className="grid size-10 place-items-center rounded-full bg-deep text-sm font-semibold text-champagne ring-2 ring-gold-tint">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  ))}
                </span>
              ) : null}
              <span className="flex flex-col gap-0.5 text-xs text-ink-soft sm:text-[0.8125rem]">
                <span className="font-medium text-ink">Loved by our customers</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <span aria-hidden className="inline-flex gap-0.5 text-star">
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
          // Below 1024px a rounded photo under the text; from 1024px it fills the right half of
          // the hero, top to bottom, and fades into the cream on its left edge.
          <div className="relative lg:absolute lg:inset-y-0 lg:right-0 lg:w-1/2">
            <HeroDrift className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] lg:absolute lg:inset-0 lg:aspect-auto lg:rounded-none lg:shadow-none lg:[mask-image:linear-gradient(to_right,transparent,black_28%)]">
              <MediaImg image={hero.image} fill priority sizes="(min-width: 1024px) 50vw, 94vw" />
            </HeroDrift>
            {sameDayLabel ? <SameDayBadge className="absolute -bottom-6 left-4 sm:-left-4 sm:bottom-10 lg:bottom-auto lg:left-[14%] lg:top-[56%]" /> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Round badge with "SAME DAY · DELIVERY ·" turning around a delivery van. */
function SameDayBadge({ className }: { className?: string }) {
  return (
    <div className={cn("grid size-24 place-items-center rounded-full bg-deep shadow-overlay ring-1 ring-champagne/40 ring-offset-4 ring-offset-deep sm:size-28", className)}>
      <SlowSpin className="col-start-1 row-start-1 size-full">
        <svg viewBox="0 0 100 100" aria-hidden className="size-full">
          <defs>
            <path id="same-day-ring" d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" />
          </defs>
          <text className="fill-champagne text-[10px] font-medium uppercase tracking-[0.3em]">
            <textPath href="#same-day-ring">Same day · Delivery ·</textPath>
          </text>
        </svg>
      </SlowSpin>
      <span className="col-start-1 row-start-1 grid size-11 place-items-center rounded-full border border-champagne/50 text-champagne">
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
    sameDayLabel
      ? { icon: Truck, title: "Same day delivery", body: sameDayLabel }
      : {
          icon: MapPin,
          title: "Delivery and pickup",
          body: "On the day you choose",
        },
    { icon: Leaf, title: "Fresh ingredients", body: "Premium and natural" },
    {
      icon: ShieldCheck,
      title: "Secure payment",
      body: "Paid safely with Paystack",
    },
    { icon: Gift, title: "Beautiful packaging", body: "Boxed with care" },
  ];
  return (
    <div className="container-page relative z-10 -mt-14 sm:-mt-16">
      <Reveal y={24}>
        <ul className="grid grid-cols-1 gap-x-4 gap-y-5 rounded-[1.25rem] border border-line bg-white p-5 shadow-card sm:grid-cols-2 sm:p-6 lg:grid-cols-4 lg:divide-x lg:divide-line lg:p-7">
          {items.map((item) => (
            <li key={item.title} className="flex items-center gap-3.5 lg:justify-center lg:px-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border border-champagne/60 text-champagne-ink">
                <item.icon aria-hidden className="size-5" strokeWidth={1.5} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{item.title}</span>
                <span className="block text-[0.8125rem] text-ink-soft">{item.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}

// ─────────────────────────────── Product rows ───────────────────────────────

function SectionBar({ id, title, href, icon: Icon }: { id: string; title: string; href: string; icon?: LucideIcon }) {
  return (
    <div className="relative flex items-end justify-between gap-4 border-b border-line pb-2 after:absolute after:-bottom-px after:left-0 after:h-px after:w-14 after:bg-champagne">
      <h2 id={id} className="inline-flex items-center gap-2.5 pb-1.5 text-[clamp(1.25rem,1.1rem+0.7vw,1.625rem)] font-medium leading-tight tracking-[-0.02em] text-ink">
        {title}
        {Icon ? <Icon aria-hidden className="size-[1.125rem] text-champagne" strokeWidth={1.75} /> : null}
      </h2>
      <Link href={href} className="group/all inline-flex min-h-11 shrink-0 items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-ink transition-colors hover:text-champagne-ink">
        View all
        <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover/all:translate-x-1" />
      </Link>
    </div>
  );
}

export function BestSellers({ products }: { products: ProductCardData[] }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="best-sellers" className="container-page pt-16 sm:pt-20">
      <SectionBar id="best-sellers" title="Best sellers" href="/shop?sort=popular" />
      <RevealGroup className="mt-7 grid grid-cols-1 gap-4 xs:grid-cols-2 sm:gap-5 lg:grid-cols-4">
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
    <section aria-labelledby="trending-now" className="container-page pt-16 sm:pt-20">
      <SectionBar id="trending-now" title="Trending now" href="/shop?sort=newest" icon={Flame} />
      <RevealGroup className="mt-7 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5">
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
  {
    label: "Anniversary",
    href: "/custom-order?event=anniversary",
    icon: Heart,
  },
  { label: "Wedding", href: "/custom-order?event=wedding", icon: Gem },
  { label: "Baby shower", href: "/custom-order?event=baby_shower", icon: Baby },
  {
    label: "Corporate",
    href: "/custom-order?event=corporate",
    icon: Briefcase,
  },
  { label: "All occasions", href: "/custom-order", icon: LayoutGrid },
];

export function Occasions() {
  return (
    <section aria-labelledby="occasions" className="container-page pt-16 sm:pt-20">
      <h2 id="occasions" className="sr-only">
        Cakes for every occasion
      </h2>
      <RevealGroup as="ul" className="grid grid-cols-2 gap-y-6 rounded-[1.25rem] bg-gold-soft px-4 py-8 xs:grid-cols-3 sm:px-6 lg:grid-cols-6 lg:py-9">
        {OCCASIONS.map((occasion) => (
          <RevealItem as="li" key={occasion.label}>
            <Link href={occasion.href} className="group/occ flex flex-col items-center gap-2.5 rounded-xl py-1 text-center outline-offset-2">
              <span className="grid size-14 place-items-center rounded-full border border-champagne/50 bg-white text-champagne-ink transition-[transform,background-color,color,border-color] duration-500 ease-[var(--ease-expo)] group-hover/occ:-translate-y-1 group-hover/occ:border-deep group-hover/occ:bg-deep group-hover/occ:text-champagne">
                <occasion.icon aria-hidden className="size-6" strokeWidth={1.4} />
              </span>
              <span className="text-[0.8125rem] font-medium text-ink">{occasion.label}</span>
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
    <section aria-labelledby="newsletter" className="mt-16 overflow-hidden bg-gold-soft sm:mt-20">
      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-8 py-12 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] lg:gap-10 lg:py-10">
        <Reveal className="hidden lg:block">
          <div className="relative size-36 overflow-hidden rounded-full ring-1 ring-champagne/60 ring-offset-[6px] ring-offset-gold-soft">
            <MediaImg image={section.image ?? images.left} fill sizes="144px" alt="" />
          </div>
        </Reveal>
        <Reveal delay={0.05}>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.22em] text-champagne-ink sm:text-xs">{section.eyebrow || "Stay sweet!"}</p>
          <h2 id="newsletter" className="mt-2.5 text-[clamp(1.375rem,1.1rem+1.2vw,1.875rem)] font-medium leading-tight tracking-[-0.025em] text-ink">
            {section.heading}
          </h2>
          {section.body ? <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-ink-soft">{section.body}</p> : null}
        </Reveal>
        <Reveal delay={0.12} className="w-full">
          <NewsletterForm source="home" tone="band" />
        </Reveal>
        <Reveal delay={0.18} className="hidden xl:block">
          <div className="relative size-32 overflow-hidden rounded-full ring-1 ring-champagne/60 ring-offset-[6px] ring-offset-gold-soft">
            <MediaImg image={images.right} fill sizes="128px" alt="" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ─────────────────────────────── Trust strip ───────────────────────────────

export function TrustStrip() {
  const items: Promise_[] = [
    { icon: BadgeCheck, title: "Quality first", body: "Premium ingredients" },
    { icon: Heart, title: "Made with love", body: "Handcrafted to order" },
    { icon: Cake, title: "Happy celebrations", body: "Across Lagos" },
    {
      icon: Headphones,
      title: "Here to help",
      body: "Questions answered fast",
    },
  ];
  return (
    <section aria-label="Why order from Jhoko Cakes" className="border-b border-line bg-white">
      <RevealGroup as="ul" className="container-page grid grid-cols-1 gap-5 py-7 xs:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <RevealItem as="li" key={item.title} className="flex items-center gap-3 lg:justify-center">
            <item.icon aria-hidden className="size-6 shrink-0 text-champagne-ink" strokeWidth={1.4} />
            <span>
              <span className="block text-[0.8125rem] font-medium text-ink">{item.title}</span>
              <span className="block text-xs text-ink-soft">{item.body}</span>
            </span>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}
