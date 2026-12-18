import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { FOOTER_NAV } from "@/lib/site";
import { getContent } from "@/modules/content";
import { formatBusinessAddress, getSettings } from "@/modules/settings";
import { Logo } from "@/components/brand/logo";

/**
 * Site footer. Contact details come from business settings; while those are still the sample
 * placeholders nothing is shown in their place, so invented details never appear on the site.
 */
export async function SiteFooter() {
  const [business, footer] = await Promise.all([getSettings("business"), getContent("footer")]);
  const real = !business.isPlaceholder;
  const address = real ? formatBusinessAddress(business) : "";
  const socials = real
    ? [
        { label: "Instagram", href: business.instagram },
        { label: "Facebook", href: business.facebook },
        { label: "TikTok", href: business.tiktok },
        { label: "X", href: business.x },
      ].filter((item) => /^https:\/\//i.test(item.href))
    : [];

  const columns = [
    { title: "Shop", links: FOOTER_NAV.shop },
    { title: "Company", links: FOOTER_NAV.company },
    { title: "Help", links: FOOTER_NAV.help },
  ];

  return (
    <footer className="on-dark bg-deep text-ivory">
      <div className="container-page grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.4fr_2fr] lg:gap-16">
        <div className="flex max-w-md flex-col gap-5">
          <Logo tone="light" className="h-28 self-start" />
          <p className="text-ivory/75">{footer.blurb}</p>
          {real && (business.phone || business.email || address) ? (
            <ul className="flex flex-col gap-2.5 text-[0.9375rem] text-ivory/85">
              {address ? (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden />
                  <span>{address}</span>
                </li>
              ) : null}
              {business.phone ? (
                <li className="flex items-center gap-2.5">
                  <Phone className="size-4 shrink-0 text-champagne" aria-hidden />
                  <a href={`tel:${business.phone}`} className="hover:text-champagne">
                    {formatPhone(business.phone)}
                  </a>
                </li>
              ) : null}
              {business.whatsapp ? (
                <li className="flex items-center gap-2.5">
                  <MessageCircle className="size-4 shrink-0 text-champagne" aria-hidden />
                  <a href={`https://wa.me/${whatsappNumber(business.whatsapp)}`} target="_blank" rel="noopener noreferrer" className="hover:text-champagne">
                    Chat on WhatsApp
                  </a>
                </li>
              ) : null}
              {business.email ? (
                <li className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-champagne" aria-hidden />
                  <a href={`mailto:${business.email}`} className="break-anywhere hover:text-champagne">
                    {business.email}
                  </a>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>

        <nav aria-label="Footer" className="grid grid-cols-1 gap-8 2xs:grid-cols-2 sm:grid-cols-3">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-eyebrow text-champagne">{column.title}</h2>
              <ul className="mt-4 flex flex-col gap-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-block py-1.5 text-[0.9375rem] text-ivory/85 transition-colors hover:text-champagne">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-ivory/15">
        <div className="container-page flex flex-col gap-3 py-6 text-sm text-ivory/65 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {business.name}. {business.tagline}
          </p>
          {socials.length ? (
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {socials.map((social) => (
                <li key={social.label}>
                  <a href={social.href} target="_blank" rel="noopener noreferrer" className="hover:text-champagne">
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
