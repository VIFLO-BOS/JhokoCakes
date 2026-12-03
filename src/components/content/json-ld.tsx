import { serialiseJsonLd } from "@/lib/seo";

/**
 * Structured data for search engines. A JSON-LD script cannot be written as React text
 * (React would HTML-escape the quotes), so the serialised object is set as the element's
 * content. `serialiseJsonLd` escapes "<", ">" and "&", which makes stored text unable to
 * close the script element or start markup.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialiseJsonLd(data) }} />;
}
