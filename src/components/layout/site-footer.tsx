import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { CSSProperties } from "react";
import { dateKeyAt } from "@/lib/dates";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { FOOTER_NAV } from "@/lib/site";
import { getContent } from "@/modules/content";
import { formatBusinessAddress, getSettings } from "@/modules/settings";
import { Logo } from "@/components/brand/logo";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { Reveal } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { cn } from "@/lib/utils";

/**
 * Site footer: the brand, the newsletter field and the link columns, a fading rule, the copyright
 * bar, and the brand name set very large, rising from the bottom edge behind the curtain bands.
 *
 * Contact details, social links and the tagline come from business settings. While those are
 * still the sample placeholders nothing is shown in their place, so invented details never
 * appear on the site.
 *
 * The account pages render this footer outside the noir scope, so it uses only the fixed noir
 * colours (never the remapped light names) and sets its own text rhythm and focus ring.
 */

type FooterLink = { label: string; href: string; external?: boolean };

const isSecureUrl = (value: string) => /^https:\/\//i.test(value);

/**
 * The giant wordmark. Sizes are in units of its container's width (cqw), so the letters can never
 * push the page sideways: the font size is 38.56% of the content width, which makes the ink of the
 * whole word, from the tip of the J's hook to the last o, span 94% of it, as the template's name
 * does. The numbers come from the display face: at -0.05em tracking the ink of "Jhoko" runs from
 * 0.014em to 2.455em, its capitals are 0.734em tall and start 0.13em below the top of a line box
 * of height 1em.
 *
 * The hook of the J only joins its stem in the lowest tenth of the capital. With less than that
 * showing the first letter is a bare bar and the name reads "lhoko", so the zone shows 95% of the
 * capital height (0.7em, which is 27% of the content width).
 */
const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
// The letters start 13% down the line box and are cut off 83% down it.
const WORDMARK_FADE = "linear-gradient(180deg, rgb(0 0 0 / 0.03) 13%, rgb(0 0 0 / 0.2) 29%, rgb(0 0 0 / 0.58) 50%, #000 70%)";
const WORDMARK_STYLE: CSSProperties = {
  backgroundImage: [
    // Heavy grain. It is a layer of the letters' own fill, so it cannot spill onto the dark page.
    NOISE,
    // Folds inside the letters. They are measured from the word and not from the page, so they
    // fall out of step with the page's curtain bands and the strips come out uneven, like cloth.
    "repeating-linear-gradient(90deg, rgb(10 7 3 / 0.3) 0 0.136em, rgb(10 7 3 / 0) 0.136em 0.272em)",
    // The hottest light, low in the middle.
    "radial-gradient(34% 30% at 50% 82%, rgb(244 196 100 / 0.85) 0%, rgb(244 196 100 / 0) 100%)",
    // Amber in the middle, deeper to the right, dark bronze at both ends.
    "linear-gradient(90deg, #4a300a 0%, #7a5214 14%, #b97c24 34%, #e2a23a 50%, #c4832a 66%, #8a5a16 84%, #4a300a 100%)",
  ].join(", "),
  backgroundSize: "200px 200px, auto, auto, auto",
  backgroundBlendMode: "overlay, normal, normal, normal",
  // The tops of the letters fade to almost nothing; the light is at the foot.
  WebkitMaskImage: WORDMARK_FADE,
  maskImage: WORDMARK_FADE,
};

export async function SiteFooter() {
  const [business, footer, home] = await Promise.all([getSettings("business"), getContent("footer"), getContent("home")]);
  const real = !business.isPlaceholder;
  const address = real ? formatBusinessAddress(business) : "";
  const hasContact = real && Boolean(address || business.phone || business.whatsapp || business.email);

  const socials: FooterLink[] = real
    ? [
        { label: "Instagram", href: business.instagram },
        { label: "Facebook", href: business.facebook },
        { label: "TikTok", href: business.tiktok },
        { label: "X", href: business.x },
      ]
        .filter((item) => isSecureUrl(item.href))
        .map((item) => ({ ...item, external: true }))
    : [];

  const columns: { title: string; links: readonly FooterLink[] }[] = [
    { title: "Shop", links: FOOTER_NAV.shop },
    { title: "Company", links: FOOTER_NAV.company },
    { title: "Help", links: FOOTER_NAV.help },
    ...(socials.length ? [{ title: "Follow us", links: socials }] : []),
  ];

  // Four columns and the brand block need 1280px to sit in one row; three need 1024px.
  const wide = columns.length > 3;

  // Staff switch the sign-up off with the newsletter section of the home page editor.
  const newsletter = home.sections.find((section) => section.key === "newsletter");
  const showNewsletter = newsletter ? newsletter.enabled : true;
  const newsletterTitle = newsletter?.heading.trim() || "News from the bakery";
  const newsletterBody = newsletter?.body.trim() ?? "";

  // The business runs on Lagos time, so the year turns over with Lagos.
  const year = dateKeyAt(new Date()).slice(0, 4);
  const tagline = real ? business.tagline.trim() : "";

  const contactLink = "inline-flex min-h-11 items-center gap-3 rounded-[4px] text-fg-80 transition-colors duration-200 hover:text-gold-bright";
  const contactIcon = "size-4 shrink-0 text-gold-bright";

  return (
    <footer className="relative isolate overflow-clip bg-noir pt-[3.75rem] leading-[1.4] tracking-[-0.02em] text-fg-80 md:pt-20 [&_:focus-visible]:outline-gold-bright">
      {/* A warm lift rising from the foot of the page; the curtain bands only show where it lights them. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(58%_64%_at_50%_100%,rgb(233_169_60/0.17),rgb(233_169_60/0.05)_52%,transparent_80%)]" />

      <div className="container-site relative z-10">
        <div className={cn("flex flex-col gap-14", wide ? "xl:flex-row xl:justify-between xl:gap-16" : "lg:flex-row lg:justify-between lg:gap-16")}>
          <Reveal y={30} delay={0.15} className="w-full max-w-[25rem]">
            <Link href="/" aria-label="Jhoko Cakes home" className="inline-flex min-h-11 items-center rounded-[4px]">
              {/* The full name needs 258px: below 320px the lockup is "Jhoko" alone. */}
              <Logo size="lg" tone="light" gilt cakes={false} className="2xs:hidden" />
              <Logo size="lg" tone="light" gilt cakes className="hidden 2xs:inline-flex" />
            </Link>

            {footer.blurb ? <p className="mt-5 max-w-[25rem] text-fg-60">{footer.blurb}</p> : null}

            {hasContact ? (
              <ul className="mt-4 flex max-w-[25rem] flex-col">
                {address ? (
                  <li>
                    {isSecureUrl(business.mapUrl) ? (
                      <a href={business.mapUrl} target="_blank" rel="noopener noreferrer" className={contactLink}>
                        <MapPin className={contactIcon} strokeWidth={1.5} aria-hidden />
                        <span className="break-anywhere py-2">{address}</span>
                      </a>
                    ) : (
                      <p className="flex min-h-11 items-center gap-3">
                        <MapPin className={contactIcon} strokeWidth={1.5} aria-hidden />
                        <span className="break-anywhere py-2">{address}</span>
                      </p>
                    )}
                  </li>
                ) : null}
                {business.phone ? (
                  <li>
                    <a href={`tel:${business.phone}`} className={contactLink}>
                      <Phone className={contactIcon} strokeWidth={1.5} aria-hidden />
                      {formatPhone(business.phone)}
                    </a>
                  </li>
                ) : null}
                {business.whatsapp ? (
                  <li>
                    <a href={`https://wa.me/${whatsappNumber(business.whatsapp)}`} target="_blank" rel="noopener noreferrer" className={contactLink}>
                      <MessageCircle className={contactIcon} strokeWidth={1.5} aria-hidden />
                      Chat on WhatsApp
                    </a>
                  </li>
                ) : null}
                {business.email ? (
                  <li>
                    <a href={`mailto:${business.email}`} className={contactLink}>
                      <Mail className={contactIcon} strokeWidth={1.5} aria-hidden />
                      <span className="break-anywhere py-2">{business.email}</span>
                    </a>
                  </li>
                ) : null}
              </ul>
            ) : null}

            {showNewsletter ? (
              <section aria-labelledby="footer-newsletter" className="mt-10 max-w-[25rem]">
                <h2 id="footer-newsletter" className="font-display text-xl leading-none font-normal tracking-[-0.02em] text-fg-80 md:text-2xl">
                  {newsletterTitle}
                </h2>
                {newsletterBody ? <p className="mt-3 text-fg-60">{newsletterBody}</p> : null}
                <div className="mt-5">
                  <NewsletterForm source="footer" tone="noir" />
                </div>
              </section>
            ) : null}
          </Reveal>

          <Reveal y={30} delay={0.25} className={wide ? "xl:shrink-0" : "lg:shrink-0"}>
            {/* One column below 320px; two pushed apart on phones, as in the template; all in one row from 640px, at the far right from 1024px. */}
            <nav
              aria-label="Footer"
              className={cn(
                "grid grid-cols-1 gap-y-10 2xs:grid-cols-[auto_auto] 2xs:justify-between 2xs:gap-x-6 sm:flex sm:justify-between sm:gap-x-10 min-[90rem]:gap-x-[6.1875rem]",
                wide ? "xl:justify-end xl:gap-x-16" : "lg:justify-end lg:gap-x-16 xl:gap-x-20",
              )}
            >
              {columns.map((column) => (
                <div key={column.title} className="min-w-0">
                  <h2 className="font-display text-xl leading-none font-normal tracking-[-0.02em] text-fg-80 md:text-2xl">{column.title}</h2>
                  {/* 44px rows; the text of the first link starts 12px under the title, as in the template. */}
                  <ul className="mt-1.5 flex flex-col md:mt-0.5">
                    {column.links.map((link) => (
                      <li key={link.href}>
                        {link.external ? (
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 min-w-11 items-center rounded-[4px] text-fg-60 transition-colors duration-200 hover:text-gold-bright md:text-xl md:tracking-[-0.04em]"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className="inline-flex min-h-11 min-w-11 items-center rounded-[4px] text-fg-60 transition-colors duration-200 hover:text-gold-bright md:text-xl md:tracking-[-0.04em]"
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </Reveal>
        </div>

        <div aria-hidden="true" className="rule-fade mt-9 lg:mt-20" />

        <div className="flex flex-col gap-x-10 gap-y-2.5 pt-9 leading-[1.2] sm:flex-row sm:justify-between">
          <p>
            © {year} {business.name}. All rights reserved
          </p>
          {tagline ? <p className="text-fg-60 sm:text-right">{tagline}</p> : null}
        </div>
      </div>

      {/* The wordmark. Decorative: the brand name is already in the lockup above. */}
      <div
        aria-hidden="true"
        className="grain pointer-events-none relative mt-8 select-none bg-[radial-gradient(64%_100%_at_50%_100%,rgb(233_169_60/0.16),transparent_72%)] after:[mask-image:linear-gradient(180deg,transparent,#000_45%)] md:mt-3"
      >
        <div className="container-site">
          <div className="@container">
            <div className="relative h-[27cqw] overflow-hidden">
              {/* The ink sits 0.019em right of the middle of the text box, so the word is nudged left by that much to centre it. */}
              <span
                className="absolute top-[-0.13em] left-1/2 -ml-[0.019em] -translate-x-1/2 bg-clip-text px-[0.06em] font-display text-[38.56cqw] leading-none font-medium tracking-[-0.05em] whitespace-nowrap text-transparent"
                style={WORDMARK_STYLE}
              >
                Jhoko
              </span>
            </div>
          </div>
        </div>
        {/* Over the letters: a few stars and glints. */}
        <StarField count={10} seed={23} twinkle glints={4} className="z-[2]" />
      </div>

      {/* The folds of the curtain, over the glow and the letters and under the text: every second strip is dimmed. */}
      <div aria-hidden="true" className="curtain-bands pointer-events-none absolute inset-0 z-[1]" />
    </footer>
  );
}
