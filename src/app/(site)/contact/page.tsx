import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { formatBusinessAddress, getSettings } from "@/modules/settings";
import { BusinessJsonLd } from "@/components/content/business-json-ld";
import { ContactForm } from "@/components/content/contact-form";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { IconTile, inlineLink } from "@/components/content/parts";
import { openingHoursRows } from "@/components/content/schedule";
import { ScheduleList } from "@/components/content/schedule-list";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { GlowCard } from "@/components/noir/surface";

/** Served from cache; refreshed when staff change the business settings, and at least hourly. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Contact us",
  description: `Ask about an order, a custom cake or an event. Send ${SITE_NAME} a message, or find our phone number, WhatsApp, address and opening hours.`,
  path: "/contact",
});

/** A map link for the address: the one staff saved, or a search for the address itself. Never an embedded map. */
function mapHref(mapUrl: string, address: string): string | null {
  if (/^https:\/\//i.test(mapUrl)) return mapUrl;
  if (!address) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

const HELP_LINKS = [
  { href: "/track-order", label: "Track an order" },
  { href: "/faq", label: "Read common questions" },
  { href: "/custom-order", label: "Request a custom cake" },
];

export default async function ContactPage() {
  const [business, hours] = await Promise.all([getSettings("business"), getSettings("hours")]);
  // While the settings still hold the sample details, none of them are shown (as in the footer).
  const real = !business.isPlaceholder;
  const address = real ? formatBusinessAddress(business) : "";
  const map = real ? mapHref(business.mapUrl, address) : null;
  const phone = real ? business.phone : "";
  const whatsapp = real ? business.whatsapp : "";
  const email = real ? business.email : "";
  const hasDetails = Boolean(phone || whatsapp || email || address);

  const channels = [
    phone ? { key: "phone", icon: Phone, label: "Call us", content: <a href={`tel:${phone}`} className={`${inlineLink} inline-flex min-h-11 items-center`}>{formatPhone(phone)}</a> } : null,
    whatsapp
      ? {
          key: "whatsapp",
          icon: MessageCircle,
          label: "WhatsApp",
          content: (
            <a href={`https://wa.me/${whatsappNumber(whatsapp)}`} target="_blank" rel="noopener noreferrer" className={`${inlineLink} inline-flex min-h-11 items-center`}>
              Chat with us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ),
        }
      : null,
    email ? { key: "email", icon: Mail, label: "Email", content: <a href={`mailto:${email}`} className={`${inlineLink} inline-flex min-h-11 items-center break-anywhere`}>{email}</a> } : null,
    address
      ? {
          key: "address",
          icon: MapPin,
          label: "Visit us",
          content: (
            <div className="flex flex-col pt-2.5">
              <address className="break-anywhere text-fg not-italic">{address}</address>
              {map ? (
                <a href={map} target="_blank" rel="noopener noreferrer" className={`${inlineLink} inline-flex min-h-11 items-center self-start`}>
                  Open in maps<span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
            </div>
          ),
        }
      : null,
  ].filter((channel) => channel !== null);

  return (
    <MotionRoot>
      <BusinessJsonLd />
      <PageIntro crumbs={pageCrumbs("Contact", "/contact")} tag="Contact" title="Send us a message" intro="Ask about an order, a custom cake or an event. We reply by email." />

      <div className="container-site grid items-start gap-6 pt-14 pb-10 min-[50.625rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] min-[50.625rem]:pt-20">
        <Reveal onLoad delay={0.5} className="min-w-0">
          <GlowCard as="section" glow="foot" aria-labelledby="contact-form-heading" className="min-w-0 p-4 2xs:p-6 min-[50.625rem]:p-8 lg:p-10">
            <h2 id="contact-form-heading" className="text-card-title text-fg">
              Your message
            </h2>
            <p className="mt-3 mb-8 text-fg-60">Tell us what you need and we will reply to the email address you give us.</p>
            <ContactForm />
          </GlowCard>
        </Reveal>

        <Reveal onLoad delay={0.6} className="min-w-0">
          <aside aria-label="Contact details" className="card-noir flex min-w-0 flex-col p-4 2xs:p-6 min-[50.625rem]:p-8">
            <section aria-labelledby="contact-reach" className="flex flex-col gap-5">
              <h2 id="contact-reach" className="text-item-title text-fg">
                Reach us directly
              </h2>
              {hasDetails ? (
                <ul className="flex flex-col gap-4">
                  {channels.map((channel) => (
                    <li key={channel.key} className="flex min-w-0 items-start gap-3.5">
                      <IconTile>
                        <channel.icon />
                      </IconTile>
                      <div className="min-w-0">
                        <p className="text-sm text-fg-60">{channel.label}</p>
                        {channel.content}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-hair-10 bg-noir-tile p-4 text-fg-80">Our phone number and address will be listed here soon. Until then, the form is the quickest way to reach us, and we reply by email.</p>
              )}
            </section>

            <div aria-hidden="true" className="rule-fade-start my-8" />

            <section aria-labelledby="contact-hours" className="flex flex-col gap-5">
              <h2 id="contact-hours" className="text-item-title text-fg">
                Opening hours
              </h2>
              <ScheduleList rows={openingHoursRows(hours)} />
              <p className="text-fg-60">
                Delivery and pickup times are on our{" "}
                <Link href="/delivery" className={inlineLink}>
                  delivery page
                </Link>
                .
              </p>
            </section>

            <div aria-hidden="true" className="rule-fade-start my-8" />

            <section aria-labelledby="contact-help" className="flex flex-col gap-2">
              <h2 id="contact-help" className="text-item-title text-fg">
                Quick help
              </h2>
              <ul className="flex flex-col">
                {HELP_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="group inline-flex min-h-11 items-center gap-1.5 rounded-[4px] font-medium text-fg-80 transition-colors duration-200 hover:text-gold-bright">
                      {link.label}
                      <ArrowUpRight aria-hidden="true" focusable="false" strokeWidth={1.5} className="size-4 shrink-0 text-gold-bright" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </Reveal>
      </div>
    </MotionRoot>
  );
}
