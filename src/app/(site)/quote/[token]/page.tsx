import type { Metadata } from "next";
import { getQuotePage } from "@/modules/custom-orders";
import { StatusScreen } from "@/components/content/parts";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { QuoteView } from "@/components/custom-orders/quote-view";
import { MotionRoot } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";

export const metadata: Metadata = { title: "Your quotation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** A quotation opened by its private link. Only the latest version can be accepted (ARCHITECTURE §11.1 step 4). */
export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const page = await getQuotePage(token);

  if (page.state === "invalid") {
    return (
      <MotionRoot>
        <StatusScreen
          tag="Quotation"
          title="This quotation link does not work"
          actions={
            <>
              <PillLink href="/contact">Contact us</PillLink>
              <PillLink href="/custom-order" variant="outline">
                Start a new request
              </PillLink>
            </>
          }
        >
          <p>It may be incomplete. Open it again from the email we sent you, making sure the whole link is used. If it still does not work, contact us and we will send it again.</p>
        </StatusScreen>
      </MotionRoot>
    );
  }

  if (page.state === "outdated") {
    return (
      <MotionRoot>
        <StatusScreen
          tag={`Quotation ${page.quoteNumber}`}
          title="This quotation was updated"
          actions={page.currentPath ? <PillLink href={page.currentPath}>See the current version</PillLink> : null}
          footer={
            <div className="card-noir p-4 2xs:p-6">
              <p className="text-fg-80">If you have questions about the changes, talk to us.</p>
              <BakeryContactLinks contact={page.contact} tone="noir" className="mt-5" />
            </div>
          }
        >
          <p>
            {page.currentPath
              ? "We have sent a newer version of this quotation. Only the latest version can be accepted."
              : "We are preparing a new version of this quotation and will email it to you as soon as it is ready. Only the latest version can be accepted."}
          </p>
        </StatusScreen>
      </MotionRoot>
    );
  }

  return (
    <MotionRoot>
      <QuoteView token={token} quotation={page.quotation} order={page.order} taxLabel={page.taxLabel} conversationPath={page.conversationPath} contact={page.contact} />
    </MotionRoot>
  );
}
