import { WEEKDAY_NAMES, minutesToTimeInput } from "@/lib/dates";
import { absoluteUrl } from "@/lib/site";
import { getSettings } from "@/modules/settings";
import { JsonLd } from "@/components/content/json-ld";

/**
 * `Bakery` structured data from the business settings and opening hours. Renders nothing while the settings
 * still hold the sample details (`isPlaceholder`), so search engines never see invented contact data.
 */
export async function BusinessJsonLd() {
  const [business, hours] = await Promise.all([getSettings("business"), getSettings("hours")]);
  if (business.isPlaceholder) return null;

  const sameAs = [business.instagram, business.facebook, business.tiktok, business.x].filter((url) => /^https?:\/\//i.test(url));
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Bakery",
    name: business.name,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icon.png"),
    image: absoluteUrl("/icon.png"),
    currenciesAccepted: "NGN",
  };
  if (business.tagline) data.slogan = business.tagline;
  if (business.email) data.email = business.email;
  if (business.phone) data.telephone = business.phone;
  if (business.addressLine || business.city) {
    data.address = {
      "@type": "PostalAddress",
      streetAddress: business.addressLine || undefined,
      addressLocality: business.city || undefined,
      addressRegion: business.state || undefined,
      addressCountry: business.country || "NG",
    };
  }
  if (business.mapUrl && /^https?:\/\//i.test(business.mapUrl)) data.hasMap = business.mapUrl;
  if (sameAs.length) data.sameAs = sameAs;
  const open = hours.days.filter((day) => !day.closed);
  if (open.length) {
    data.openingHoursSpecification = open.map((day) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${WEEKDAY_NAMES[day.day] ?? ""}`,
      opens: minutesToTimeInput(day.open),
      closes: minutesToTimeInput(day.close),
    }));
  }

  return <JsonLd data={data} />;
}
