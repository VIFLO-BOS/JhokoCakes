import type { Metadata } from "next";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { getContent } from "@/modules/content";
import { FramedMedia } from "@/components/brand/framed-media";
import { SectionHeading } from "@/components/brand/section-heading";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { CtaBand } from "@/components/content/cta-band";
import { JsonLd } from "@/components/content/json-ld";
import { pageCrumbs } from "@/components/content/page-intro";
import { Paragraphs } from "@/components/data/markdown";

/** Served from cache; refreshed when staff publish the about content, and at least hourly. */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const about = await getContent("about");
  return pageMetadata({
    title: about.eyebrow || "Our story",
    description: about.intro || `The story behind ${SITE_NAME}: celebration cakes, small chops and exotic drinks, made to order.`,
    path: "/about",
    image: about.image,
  });
}

export default async function AboutPage() {
  const about = await getContent("about");
  const name = about.eyebrow || "Our story";
  const crumbs = pageCrumbs(name, "/about");
  const columns = about.values.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : about.values.length === 3 ? "md:grid-cols-3" : about.values.length === 2 ? "sm:grid-cols-2" : "";

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />

      <section aria-labelledby="about-heading" className="container-page pt-4 sm:pt-8">
        <Breadcrumbs items={crumbs} />
        <div className={cn("mt-6 grid items-center gap-8 sm:mt-10", about.image && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14")}>
          <div className={cn("flex min-w-0 flex-col", !about.image && "max-w-3xl")}>
            {about.eyebrow ? <p className="text-eyebrow text-champagne-ink">{about.eyebrow}</p> : null}
            <h1 id="about-heading" className={cn("text-display text-espresso", about.eyebrow && "mt-4")}>
              {about.heading || name}
            </h1>
            {about.intro ? <p className="text-body-lg mt-5 max-w-[52ch] text-cocoa sm:mt-6">{about.intro}</p> : null}
          </div>
          {about.image ? <FramedMedia image={about.image} ratio="landscape" sizes="(min-width: 1400px) 680px, (min-width: 1024px) 52vw, 94vw" priority className="rounded-card" /> : null}
        </div>
      </section>

      {about.story ? (
        <section aria-labelledby="about-story" className="container-page section-y">
          <div className={cn("grid items-center gap-10", about.secondaryImage && "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16")}>
            <div className={cn("flex min-w-0 flex-col gap-6", !about.secondaryImage && "mx-auto max-w-3xl")}>
              <SectionHeading id="about-story" eyebrow="The story" heading="How we work" align="left" />
              <Paragraphs text={about.story} className="text-body-lg max-w-[60ch] text-cocoa" />
            </div>
            {/* Landscape on phones, where a tall photo would fill the screen; portrait beside the text from 1024px. */}
            {about.secondaryImage ? (
              <FramedMedia image={about.secondaryImage} ratio="none" sizes="(min-width: 1400px) 640px, (min-width: 1024px) 48vw, 94vw" className="aspect-[3/2] w-full rounded-card lg:aspect-[4/5]" />
            ) : null}
          </div>
        </section>
      ) : null}

      {about.values.length > 0 ? (
        <section aria-labelledby="about-values" className="bg-ivory-deep">
          <div className="container-page section-y">
            <SectionHeading id="about-values" eyebrow="Our values" heading="What we stand for" />
            <ol className={cn("mt-10 grid gap-4 sm:mt-14 sm:gap-5", columns)}>
              {about.values.map((value, index) => (
                <li key={`${value.title}-${index}`} className="flex min-w-0 flex-col rounded-card bg-white p-6 shadow-card sm:p-8">
                  <p aria-hidden className="text-eyebrow text-champagne-ink">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="text-h3 mt-3 break-anywhere text-espresso">{value.title}</h3>
                  {value.body ? <p className="mt-2 text-cocoa">{value.body}</p> : null}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <CtaBand
        id="about-next"
        eyebrow="Ready when you are"
        heading="Let us make your next celebration"
        body="Order a house favourite for the date you need, or tell us about the cake you have in mind."
        primary={{ href: "/shop", label: "Shop the menu" }}
        secondary={[
          { href: "/custom-order", label: "Design a custom cake" },
          { href: "/contact", label: "Contact us" },
        ]}
      />
    </>
  );
}
