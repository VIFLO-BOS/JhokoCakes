import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { faqJsonLd, pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { FAQ_GROUPS, FAQ_GROUP_LABELS, listFaqs } from "@/modules/content";
import { CtaBand } from "@/components/content/cta-band";
import { JsonLd } from "@/components/content/json-ld";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyState } from "@/components/data/empty-state";
import { Paragraphs } from "@/components/data/markdown";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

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
    <>
      {faqs.length > 0 ? <JsonLd data={faqJsonLd(faqs.map((faq) => ({ question: faq.question, answer: faq.answer })))} /> : null}

      <PageIntro
        crumbs={pageCrumbs("FAQ", "/faq")}
        eyebrow="Questions"
        title="Frequently asked questions"
        intro="How ordering works, from choosing a date to the moment your order arrives. If your question is not here, ask us."
      >
        {groups.length > 1 ? (
          <nav aria-label="Topics" className="mt-7">
            <ul className="flex flex-wrap gap-2">
              {groups.map((entry) => (
                <li key={entry.group}>
                  <a
                    href={`#faq-${entry.group}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-white px-4 text-[0.9375rem] font-medium text-espresso transition-colors duration-150 ease-brand hover:border-espresso"
                  >
                    {entry.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </PageIntro>

      <div className="container-page section-y-sm">
        {groups.length === 0 ? (
          <EmptyState
            icon={<MessageCircleQuestion />}
            title="No questions here yet"
            description="We are writing up answers to common questions. Until then, we are happy to answer yours directly."
            action={
              <Button asChild variant="secondary">
                <Link href="/contact">Contact us</Link>
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-12 sm:gap-16">
            {groups.map((entry) => (
              <section key={entry.group} id={`faq-${entry.group}`} aria-labelledby={`faq-${entry.group}-heading`} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
                <h2 id={`faq-${entry.group}-heading`} className="text-h2 break-anywhere text-espresso">
                  {entry.label}
                </h2>
                <Accordion type="multiple" className="min-w-0 border-t border-line">
                  {entry.items.map((faq) => (
                    <AccordionItem key={faq.id} value={faq.id}>
                      <AccordionTrigger className="text-body-lg">{faq.question}</AccordionTrigger>
                      <AccordionContent>
                        <Paragraphs text={faq.answer} className="max-w-[62ch]" />
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            ))}
          </div>
        )}
      </div>

      <CtaBand
        id="faq-more"
        afterSection
        eyebrow="Still wondering?"
        heading="Ask us anything"
        body="Send a message and we will reply by email, or read how delivery and pickup work."
        primary={{ href: "/contact", label: "Contact us" }}
        secondary={[{ href: "/delivery", label: "Delivery and pickup" }]}
      />
    </>
  );
}
