import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";
import { LogoLink } from "@/components/brand/logo";

/**
 * The page used when no route layout is available: the root "not found", error and global error
 * screens. It carries its own slim header and footer because the site navigation lives in the
 * (site) layout, which is not rendered here. No hooks, so it works on the server and in error
 * boundaries alike.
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
    <div className="flex min-h-dvh flex-col bg-ivory">
      <header className="container-page py-3">
        <LogoLink className="grid size-14 place-items-center rounded-[1.125rem] bg-white shadow-card 2xs:size-16 2xs:rounded-[1.25rem]" logoClassName="h-[2.875rem] 2xs:h-[3.25rem]" />
      </header>

      <main id="main" className="container-narrow flex flex-1 flex-col items-center justify-center py-12 text-center sm:py-20">
        <p className="text-eyebrow text-champagne-ink">{eyebrow}</p>
        <h1 className="text-h1 mt-4 text-espresso">{title}</h1>
        <p className="text-body-lg mt-5 max-w-[48ch] text-cocoa">{description}</p>
        {children ? <div className="mt-8 flex w-full flex-col items-center gap-6">{children}</div> : null}
        {reference ? (
          <p className="mt-6 text-sm text-muted break-anywhere">
            If you contact us about this, quote reference <span className="font-mono text-cocoa">{reference}</span>.
          </p>
        ) : null}
        {places ? (
          <nav aria-label="Useful pages" className="mt-12 w-full border-t border-line pt-8">
            <ul className="flex flex-wrap justify-center gap-x-2 gap-y-1">
              {PLACES.map((place) => (
                <li key={place.href}>
                  <Link href={place.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.9375rem] font-medium text-cocoa transition-colors duration-150 ease-brand hover:bg-ivory-deep hover:text-espresso">
                    {place.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </main>

      <footer className="container-page py-6 text-center text-sm text-muted">
        © {SITE_NAME}
      </footer>
    </div>
  );
}
