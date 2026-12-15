import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { EmptyState } from "@/components/data/empty-state";

/** Served from cache; refreshed when staff publish either policy, and at least hourly. */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const terms = await getContent("policy:terms");
  return pageMetadata({
    title: terms.title || "Terms of service",
    description: `The terms that apply when you order from ${SITE_NAME}: orders, prices and payment, custom orders, changes, cancellations and refunds, allergens, delivery and pickup.`,
    path: "/terms",
  });
}

/**
 * The terms of sale, with the refunds and cancellations policy as its own section (#refunds):
 * checkout and registration link here as "the terms", and the terms refer to the refund policy.
 */
export default async function TermsPage() {
  const [terms, refunds, termsPublishedAt, refundsPublishedAt] = await Promise.all([
    getContent("policy:terms"),
    getContent("policy:refunds"),
    getContentPublishedAt("policy:terms"),
    getContentPublishedAt("policy:refunds"),
  ]);
  const title = terms.title || "Terms of service";
  const refundsTitle = refunds.title || "Refunds and cancellations";
  const updated = [termsPublishedAt, refundsPublishedAt].filter((date): date is Date => date !== null).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  return (
    <>
      <PageIntro crumbs={pageCrumbs(title, "/terms")} eyebrow="Legal" title={title} narrow>
        <LastUpdated at={updated} className="mt-4" />
        {terms.body && refunds.body ? (
          <p className="mt-4 text-cocoa">
            Looking for cancellations and refunds?{" "}
            <a href="#refunds" className="font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
              {refundsTitle}
            </a>{" "}
            is the last section of this page.
          </p>
        ) : null}
      </PageIntro>

      <div className="container-narrow section-y-sm flex flex-col gap-14 sm:gap-16">
        {terms.body ? (
          <article aria-label={title}>
            <PolicyBody source={terms.body} />
          </article>
        ) : null}

        {refunds.body ? (
          <section id="refunds" aria-labelledby="refunds-heading" className="border-t border-line-strong pt-10 sm:pt-14">
            <h2 id="refunds-heading" className="text-h2 text-espresso">
              {refundsTitle}
            </h2>
            {/* Its own headings sit one level under this section's h2. */}
            <PolicyBody source={refunds.body} top="h3" className="mt-6" />
          </section>
        ) : null}

        {!terms.body && !refunds.body ? (
          <EmptyState icon={<FileText />} title="Our terms are being written" description="If you have a question about an order in the meantime, contact us." />
        ) : null}
      </div>
    </>
  );
}
