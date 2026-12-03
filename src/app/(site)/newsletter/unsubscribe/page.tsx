import type { Metadata } from "next";
import { MailX } from "lucide-react";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { isUnsubscribeLinkValid } from "@/modules/content/newsletter-unsubscribe";
import { ArrowLink } from "@/components/brand/arrow-button";
import { StatusPage } from "@/components/checkout/status-hero";
import { UnsubscribePanel } from "./unsubscribe-panel";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The unsubscribe link from newsletter emails (`?e&t`). Nothing changes until the reader confirms. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const email = readParam(params, "e").toLowerCase();
  const token = readParam(params, "t");

  if (!email || !token || !isUnsubscribeLinkValid(email, token)) {
    return (
      <StatusPage
        tone="neutral"
        icon={<MailX />}
        title="This unsubscribe link does not work"
        actions={
          <ArrowLink href="/contact" size="lg">
            Contact us
          </ArrowLink>
        }
      >
        <p>It may be incomplete. Use the unsubscribe link at the bottom of our most recent email. If you keep receiving emails you did not ask for, contact us and we will remove your address.</p>
      </StatusPage>
    );
  }

  return (
    <div className="container-narrow py-10 sm:py-16">
      <p className="text-eyebrow text-champagne-ink">Newsletter</p>
      <h1 className="text-h1 mt-2">Unsubscribe from our newsletter</h1>
      <p className="text-body-lg mt-3 max-w-[56ch] text-cocoa">
        We will stop sending newsletters to <span className="font-medium break-anywhere text-espresso">{email}</span>. Emails about your orders and custom requests are not affected.
      </p>
      <div className="mt-8 rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-8">
        <UnsubscribePanel email={email} token={token} />
      </div>
    </div>
  );
}
