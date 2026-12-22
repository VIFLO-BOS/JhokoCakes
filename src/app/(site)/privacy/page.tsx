import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyNote } from "@/components/content/parts";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";

/** Served from cache; refreshed when staff publish the policy, and at least hourly. */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const policy = await getContent("policy:privacy");
  return pageMetadata({
    title: policy.title || "Privacy policy",
    description: `What personal information ${SITE_NAME} collects when you order, how it is used and shared, how long it is kept, and your rights.`,
    path: "/privacy",
  });
}

export default async function PrivacyPage() {
  const [policy, publishedAt] = await Promise.all([getContent("policy:privacy"), getContentPublishedAt("policy:privacy")]);
  const title = policy.title || "Privacy policy";

  return (
    <MotionRoot>
      <PageIntro crumbs={pageCrumbs(title, "/privacy")} tag="Legal" title={title} narrow>
        <LastUpdated at={publishedAt} className="mt-6" />
      </PageIntro>
      <article aria-label={title} className="container-site-narrow pt-14 pb-10 min-[50.625rem]:pt-20">
        <Reveal onLoad y={30} delay={0.5} className="mx-auto max-w-[68ch]">
          {policy.body ? (
            <PolicyBody source={policy.body} tone="noir" />
          ) : (
            <EmptyNote
              icon={<FileText />}
              title="This policy is being written"
              description="If you have a question about your personal information in the meantime, contact us."
              action={
                <PillLink href="/contact" variant="outline">
                  Contact us
                </PillLink>
              }
            />
          )}
        </Reveal>
      </article>
    </MotionRoot>
  );
}
