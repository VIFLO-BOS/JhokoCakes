import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { formatBusinessAddress, getSettings } from "@/modules/settings";
import { BusinessJsonLd } from "@/components/content/business-json-ld";
import { ContactForm } from "@/components/content/contact-form";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { openingHoursRows } from "@/components/content/schedule";
import { ScheduleList } from "@/components/content/schedule-list";
import { Alert } from "@/components/ui/alert";

/** Served from cache; refreshed when staff change the business settings, and at least hourly. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Contact us",
  description: `Questions about an order, a custom cake or an event? Send ${SITE_NAME} a message, or find our phone number, WhatsApp, address and opening hours.`,
  path: "/contact",
});

/** A map link for the address: the one staff saved, or a search for the address itself. Never an embedded map. */
function mapHref(mapUrl: string, address: string): string | null {
  if (/^https:\/\//i.test(mapUrl)) return mapUrl;
  if (!address) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

const linkClasses = "font-medium text-espresso underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-brand hover:decoration-espresso";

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
    phone ? { key: "phone", icon: Phone, label: "Call us", content: <a href={`tel:${phone}`} className={linkClasses}>{formatPhone(phone)}</a> } : null,
    whatsapp
      ? {
          key: "whatsapp",
          icon: MessageCircle,
          label: "WhatsApp",
          content: (
            <a href={`https://wa.me/${whatsappNumber(whatsapp)}`} target="_blank" rel="noopener noreferrer" className={linkClasses}>
              Chat with us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ),
        }
      : null,
    email ? { key: "email", icon: Mail, label: "Email", content: <a href={`mailto:${email}`} className={`${linkClasses} break-anywhere`}>{email}</a> } : null,
    address
      ? {
          key: "address",
          icon: MapPin,
          label: "Visit us",
          content: (
            <div className="flex flex-col gap-1">
              <address className="not-italic break-anywhere text-espresso">{address}</address>
              {map ? (
                <a href={map} target="_blank" rel="noopener noreferrer" className={`${linkClasses} inline-flex min-h-11 items-center self-start sm:min-h-0`}>
                  Open in maps<span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
            </div>
          ),
        }
      : null,
  ].filter((channel) => channel !== null);

  return (
    <>
      <BusinessJsonLd />
      <PageIntro
        crumbs={pageCrumbs("Contact", "/contact")}
        eyebrow="Contact"
        title="We would love to hear from you"
        intro="Questions about an order, a custom cake or an event? We are happy to help."
      />

      <div className="container-page section-y-sm grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
        <section aria-labelledby="contact-form-heading" className="min-w-0 rounded-card bg-white p-4 shadow-card 2xs:p-6 sm:p-8 lg:p-10">
          <h2 id="contact-form-heading" className="text-h2 text-espresso">
            Send us a message
          </h2>
          <p className="mt-2 mb-6 text-cocoa sm:mb-8">Tell us what you need and we will reply to the email address you give us.</p>
          <ContactForm />
        </section>

        <aside aria-label="Contact details" className="flex min-w-0 flex-col gap-6 rounded-card bg-ivory-deep p-4 2xs:p-6 sm:p-8">
          <section aria-labelledby="contact-reach" className="flex flex-col gap-4">
            <h2 id="contact-reach" className="text-h3 text-espresso">
              Reach us directly
            </h2>
            {hasDetails ? (
              <ul className="flex flex-col gap-4">
                {channels.map((channel) => (
                  <li key={channel.key} className="flex min-w-0 items-start gap-3">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-cocoa">
                      <channel.icon className="size-[1.125rem]" />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm text-muted">{channel.label}</p>
                      {channel.content}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Alert tone="neutral">Our phone number and address will be listed here soon. Until then, the form is the quickest way to reach us, and we reply by email.</Alert>
            )}
          </section>

          <section aria-labelledby="contact-hours" className="flex flex-col gap-4 border-t border-line-strong pt-6">
            <h2 id="contact-hours" className="flex items-center gap-2.5 text-h3 text-espresso">
              <Clock aria-hidden className="size-5 shrink-0 text-champagne-ink" />
              Opening hours
            </h2>
            <ScheduleList rows={openingHoursRows(hours)} />
            <p className="text-sm text-muted">
              Delivery and pickup times are on our{" "}
              <Link href="/delivery" className={linkClasses}>
                delivery page
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="contact-help" className="flex flex-col gap-3 border-t border-line-strong pt-6">
            <h2 id="contact-help" className="text-title text-espresso">
              Quick help
            </h2>
            <ul className="flex flex-col">
              {[
                { href: "/track-order", label: "Track an order" },
                { href: "/faq", label: "Read common questions" },
                { href: "/custom-order", label: "Request a custom cake" },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={`${linkClasses} inline-flex min-h-11 items-center`}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
