import type { Metadata } from "next";
import Link from "next/link";
import { History, SearchX } from "lucide-react";
import { getQuotePage } from "@/modules/custom-orders";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FitLabel } from "@/components/checkout/fit-label";
import { StatusPage } from "@/components/checkout/status-hero";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { QuoteView } from "@/components/custom-orders/quote-view";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Your quotation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** A quotation opened by its private link. Only the latest version can be accepted (ARCHITECTURE §11.1 step 4). */
export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const page = await getQuotePage(token);

  if (page.state === "invalid") {
    return (
      <StatusPage
        tone="neutral"
        icon={<SearchX />}
        title="This quotation link does not work"
        actions={
          <>
            <ArrowLink href="/contact" size="lg">
              Contact us
            </ArrowLink>
            <Button asChild variant="secondary" size="lg">
              <Link href="/custom-order">Start a new request</Link>
            </Button>
          </>
        }
      >
        <p>It may be incomplete. Open it again from the email we sent you, making sure the whole link is used. If it still does not work, contact us and we will send it again.</p>
      </StatusPage>
    );
  }

  if (page.state === "outdated") {
    return (
      <StatusPage
        tone="info"
        icon={<History />}
        eyebrow={`Quotation ${page.quoteNumber}`}
        title="This quotation was updated"
        actions={
          page.currentPath ? (
            <ArrowLink href={page.currentPath} size="lg">
              <FitLabel short="Latest version" full="See the current version" />
            </ArrowLink>
          ) : null
        }
        footer={
          <div className="rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
            <p className="text-sm text-cocoa">Questions about the changes? Talk to us.</p>
            <BakeryContactLinks contact={page.contact} className="mt-4" />
          </div>
        }
      >
        <p>
          {page.currentPath
            ? "We have sent a newer version of this quotation. Only the latest version can be accepted."
            : "We are preparing a new version of this quotation and will email it to you as soon as it is ready. Only the latest version can be accepted."}
        </p>
      </StatusPage>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <QuoteView token={token} quotation={page.quotation} order={page.order} taxLabel={page.taxLabel} conversationPath={page.conversationPath} contact={page.contact} />
    </div>
  );
}
