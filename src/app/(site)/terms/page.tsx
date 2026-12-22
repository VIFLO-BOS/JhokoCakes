import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyNote, inlineLink } from "@/components/content/parts";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";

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
    <MotionRoot>
      <PageIntro crumbs={pageCrumbs(title, "/terms")} tag="Legal" title={title} narrow>
        <LastUpdated at={updated} className="mt-6" />
        {terms.body && refunds.body ? (
          <p className="mt-2 max-w-[36rem] text-fg-60">
            For cancellations and refunds, see{" "}
            <a href="#refunds" className={inlineLink}>
              {refundsTitle}
            </a>
            , the last section of this page.
          </p>
        ) : null}
      </PageIntro>

      <div className="container-site-narrow pt-14 pb-10 min-[50.625rem]:pt-20">
        <Reveal onLoad y={30} delay={0.5} className="mx-auto flex max-w-[68ch] flex-col gap-14 min-[50.625rem]:gap-16">
          {terms.body ? (
            <article aria-label={title}>
              <PolicyBody source={terms.body} tone="noir" />
            </article>
          ) : null}

          {refunds.body ? (
            <section id="refunds" aria-labelledby="refunds-heading">
              <div aria-hidden="true" className="rule-fade-start mb-10 min-[50.625rem]:mb-14" />
              <h2 id="refunds-heading" className="text-panel break-anywhere text-fg">
                {refundsTitle}
              </h2>
              {/* Its own headings sit one level under this section's h2. */}
              <PolicyBody source={refunds.body} top="h3" tone="noir" className="mt-8" />
            </section>
          ) : null}

          {!terms.body && !refunds.body ? (
            <EmptyNote
              icon={<FileText />}
              title="Our terms are being written"
              description="If you have a question about an order in the meantime, contact us."
              action={
                <PillLink href="/contact" variant="outline">
                  Contact us
                </PillLink>
              }
            />
          ) : null}
        </Reveal>
      </div>
    </MotionRoot>
  );
}
