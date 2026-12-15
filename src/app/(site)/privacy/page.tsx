import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getContent } from "@/modules/content";
import { getContentPublishedAt } from "@/modules/content/pages-queries";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { LastUpdated, PolicyBody } from "@/components/content/policy";
import { EmptyState } from "@/components/data/empty-state";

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
    <>
      <PageIntro crumbs={pageCrumbs(title, "/privacy")} eyebrow="Legal" title={title} narrow>
        <LastUpdated at={publishedAt} className="mt-4" />
      </PageIntro>
      <article aria-label={title} className="container-narrow section-y-sm">
        {policy.body ? (
          <PolicyBody source={policy.body} />
        ) : (
          <EmptyState icon={<FileText />} title="This policy is being written" description="If you have a question about your personal information in the meantime, contact us." />
        )}
      </article>
    </>
  );
}
