import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";
import { LogoLink } from "@/components/brand/logo";
import { TagPill } from "@/components/noir/tag-pill";

/**
 * The page used when no route layout is available: the root "not found", error and global error
 * screens. It carries its own slim header and footer because the site navigation lives in the
 * (site) layout, which is not rendered here, and its own `data-theme="noir"` wrapper for the same
 * reason: a customer who lands here stays on the dark site. No hooks, so it works on the server
 * and in error boundaries alike.
 */

const PLACES = [
  { label: "Shop the menu", href: "/shop" },
  { label: "Cakes", href: "/cakes" },
  { label: "Small chops", href: "/small-chops" },
  { label: "Drinks", href: "/drinks" },
  { label: "Custom orders", href: "/custom-order" },
  { label: "Track an order", href: "/track-order" },
  { label: "Contact us", href: "/contact" },
];

type Props = {
  /** The label in the tag pill above the title. */
  eyebrow: string;
  title: string;
  description: string;
  /** Buttons and forms under the description. */
  children?: ReactNode;
  /** An opaque error reference to quote to support, never the error's message. */
  reference?: string;
  /** Show the list of useful places. */
  places?: boolean;
};

export function FallbackScreen({ eyebrow, title, description, children, reference, places = true }: Props) {
  return (
    <div data-theme="noir" className="relative flex min-h-dvh flex-col">
      {/* One soft light behind the title; it fades out before every edge of its box. */}
      <div aria-hidden="true" className="pointer-events-none absolute top-[12%] left-1/2 h-[26rem] w-[min(100%,64rem)] -translate-x-1/2 bg-[image:radial-gradient(closest-side,rgb(var(--glow)/0.14),rgb(var(--glow)/0.05)_55%,transparent)]" />

      <header className="relative container-site py-4">
        <LogoLink size="md" tone="light" className="rounded-full" />
      </header>

      <main id="main" className="relative container-site-narrow flex flex-1 flex-col items-center justify-center py-12 text-center sm:py-20">
        <TagPill className="mb-8">{eyebrow}</TagPill>
        <h1 className="max-w-full text-section text-fg lg:max-w-[55.5rem]">{title}</h1>
        <p className="mt-10 max-w-[42rem] text-lead text-fg-60">{description}</p>
        {children ? <div className="mt-10 flex w-full flex-col items-center gap-6">{children}</div> : null}
        {reference ? (
          <p className="mt-8 text-sm text-fg-60 break-anywhere">
            If you contact us about this, quote reference <span className="font-mono text-fg-80">{reference}</span>.
          </p>
        ) : null}
        {places ? (
          <nav aria-label="Useful pages" className="mt-14 w-full">
            <div aria-hidden="true" className="rule-fade" />
            <ul className="flex flex-wrap justify-center gap-2 pt-8">
              {PLACES.map((place) => (
                <li key={place.href}>
                  <Link href={place.href} className="inline-flex min-h-11 items-center rounded-full border border-hair-16 bg-hair-05 px-4 text-fg-80 transition-colors duration-200 hover:border-gold-shade hover:text-fg">
                    {place.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </main>

      <footer className="relative container-site py-6 text-center text-sm text-fg-60">© {SITE_NAME}</footer>
    </div>
  );
}
