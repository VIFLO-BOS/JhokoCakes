import type { Metadata } from "next";
import { MessageCircleQuestion } from "lucide-react";
import { faqJsonLd, pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { FAQ_GROUPS, FAQ_GROUP_LABELS, listFaqs } from "@/modules/content";
import { CtaBand } from "@/components/content/cta-band";
import { JsonLd } from "@/components/content/json-ld";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyNote } from "@/components/content/parts";
import { BlurText, MotionRoot, Reveal } from "@/components/motion/reveal";
import { FaqRows } from "@/components/noir/faq-rows";
import { PillLink } from "@/components/noir/pill-button";

/** Served from cache; refreshed when staff change the questions, and at least hourly. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Frequently asked questions",
  description: `Ordering, custom cakes, delivery and pickup, payments and our products: answers to the questions ${SITE_NAME} customers ask most.`,
  path: "/faq",
});

export default async function FaqPage() {
  const faqs = await listFaqs({ publishedOnly: true });
  const groups = FAQ_GROUPS.map((group) => ({ group, label: FAQ_GROUP_LABELS[group], items: faqs.filter((faq) => faq.group === group) })).filter((entry) => entry.items.length > 0);

  return (
    <MotionRoot>
      {faqs.length > 0 ? <JsonLd data={faqJsonLd(faqs.map((faq) => ({ question: faq.question, answer: faq.answer })))} /> : null}

      <PageIntro crumbs={pageCrumbs("FAQ", "/faq")} tag="Questions" title="Frequently asked questions" intro="How ordering, custom cakes, delivery and payment work. If your question is not here, ask us.">
        {groups.length > 1 ? (
          <nav aria-label="Topics" className="mt-10 w-full">
            <ul className="flex flex-wrap justify-center gap-2.5">
              {groups.map((entry) => (
                <li key={entry.group} className="max-w-full">
                  <PillLink href={`#faq-${entry.group}`} variant="ghost" full={false}>
                    {entry.label}
                  </PillLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </PageIntro>

      {groups.length === 0 ? (
        <div className="container-site-narrow pt-14 min-[50.625rem]:pt-20">
          <EmptyNote
            icon={<MessageCircleQuestion />}
            title="No questions here yet"
            description="We are writing up answers to common questions. Until then, send us your question and we will answer it."
            action={
              <PillLink href="/contact" variant="outline">
                Contact us
              </PillLink>
            }
          />
        </div>
      ) : (
        <div className="container-site">
          {groups.map((entry, index) => (
            // Each group is the home page's question section: the heading at the left, held under the navigation while its rows scroll past, and the rows at the right.
            <section key={entry.group} id={`faq-${entry.group}`} aria-labelledby={`faq-${entry.group}-heading`} className="pt-16 min-[50.625rem]:pt-24">
              {index > 0 ? <div aria-hidden="true" className="rule-fade mb-16 min-[50.625rem]:mb-24" /> : null}
              <div className="min-[50.625rem]:grid min-[50.625rem]:grid-cols-[minmax(0,556fr)_minmax(0,644fr)] min-[50.625rem]:items-start min-[50.625rem]:gap-x-[clamp(2.5rem,7.78vw,7rem)]">
                <div className="min-w-0 min-[50.625rem]:sticky min-[50.625rem]:top-[calc(var(--nav-h)+1rem)]">
                  <BlurText as="h2" id={`faq-${entry.group}-heading`} text={entry.label} className="max-w-full text-panel break-anywhere text-fg" />
                </div>
                <Reveal className="mt-8 min-w-0 min-[50.625rem]:mt-0">
                  <FaqRows items={entry.items.map((faq) => ({ id: faq.id, question: faq.question, answer: faq.answer }))} defaultOpenId={index === 0 ? entry.items[0]?.id : undefined} />
                </Reveal>
              </div>
            </section>
          ))}
        </div>
      )}

      <CtaBand
        id="faq-more"
        heading="Send us your question"
        body="Send a message and we will reply by email, or read how delivery and pickup work."
        primary={{ href: "/contact", label: "Contact us" }}
        secondary={[{ href: "/delivery", label: "Delivery and pickup" }]}
      />
    </MotionRoot>
  );
}
