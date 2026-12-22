import type { Metadata } from "next";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { isUnsubscribeLinkValid } from "@/modules/content/newsletter-unsubscribe";
import { PageIntro } from "@/components/content/page-intro";
import { StatusScreen } from "@/components/content/parts";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { GlowCard } from "@/components/noir/surface";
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
      <MotionRoot>
        <StatusScreen tag="Newsletter" title="This unsubscribe link does not work" actions={<PillLink href="/contact">Contact us</PillLink>}>
          <p>It may be incomplete. Use the unsubscribe link at the bottom of our most recent email. If you keep receiving emails you did not ask for, contact us and we will remove your address.</p>
        </StatusScreen>
      </MotionRoot>
    );
  }

  return (
    <MotionRoot>
      <PageIntro narrow tag="Newsletter" title="Unsubscribe from our newsletter" intro={`We will stop sending newsletters to ${email}. Emails about your orders and custom requests are not affected.`} />
      <div className="container-site-narrow pt-12 pb-10 min-[50.625rem]:pt-16">
        <Reveal onLoad y={30} delay={0.5} className="mx-auto max-w-[36rem]">
          <GlowCard glow="foot" className="p-4 2xs:p-6 min-[50.625rem]:p-8">
            <UnsubscribePanel email={email} token={token} />
          </GlowCard>
        </Reveal>
      </div>
    </MotionRoot>
  );
}
