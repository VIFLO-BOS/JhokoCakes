import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { getContent } from "@/modules/content";
import { MediaImg } from "@/components/brand/media-image";
import { CtaBand } from "@/components/content/cta-band";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { StepDisc } from "@/components/content/parts";
import { Paragraphs } from "@/components/data/markdown";
import { BlurText, MotionRoot, Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { SectionHeader } from "@/components/noir/section-header";
import { GlowCard } from "@/components/noir/surface";

/** Served from cache; refreshed when staff publish the about content, and at least hourly. */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const about = await getContent("about");
  return pageMetadata({
    title: about.eyebrow || "About us",
    description: about.intro || `About ${SITE_NAME}: cakes, small chops and drinks, made to order.`,
    path: "/about",
    image: about.image,
  });
}

/**
 * The about page: everything on it is the content staff store (tag, heading, introduction, two
 * photographs, the story and the list of values), set in the home page's blocks. A part that is
 * empty in the stored content is left out.
 */
export default async function AboutPage() {
  const about = await getContent("about");
  const name = about.eyebrow || "About us";
  const columns = about.values.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : about.values.length === 3 ? "min-[50.625rem]:grid-cols-3" : about.values.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 min-[50.625rem]:grid-cols-3";

  return (
    <MotionRoot>
      <PageIntro crumbs={pageCrumbs(name, "/about")} tag={name} title={about.heading || name} intro={about.intro || undefined} headingId="about-heading" />

      {about.image ? (
        <Reveal onLoad delay={0.5} className="container-site-narrow pt-14 min-[50.625rem]:pt-20">
          {/* 3:2 is the shape of the shop's photographs, so a phone shows the whole picture; a wide screen trims it to a band. */}
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-hair-10 bg-noir-sunken min-[50.625rem]:aspect-[2/1]">
            <MediaImg image={about.image} fill priority sizes="(min-width: 1440px) 1092px, (min-width: 810px) 92vw, 94vw" />
          </div>
        </Reveal>
      ) : null}

      {about.story ? (
        <section aria-labelledby="about-story" className="container-site section-space">
          <div className={cn("grid items-start gap-12", about.secondaryImage && "min-[50.625rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] min-[50.625rem]:gap-x-[clamp(2.5rem,6vw,6rem)]")}>
            <div className={cn("flex min-w-0 flex-col", !about.secondaryImage && "mx-auto max-w-[48rem]")}>
              <SectionHeader id="about-story" align="left" tag="The story" title="How we work" />
              <Reveal y={30} className="mt-10">
                <Paragraphs text={about.story} className="max-w-[68ch] gap-5 leading-[1.6] text-fg-80" />
              </Reveal>
            </div>
            {/* Landscape on phones, where a tall photo would fill the screen; portrait beside the text from 810px. */}
            {about.secondaryImage ? (
              <Reveal className="min-w-0">
                <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-hair-10 bg-noir-sunken min-[50.625rem]:aspect-[4/5]">
                  <MediaImg image={about.secondaryImage} fill sizes="(min-width: 1440px) 600px, (min-width: 810px) 44vw, 94vw" />
                </div>
              </Reveal>
            ) : null}
          </div>
        </section>
      ) : null}

      {about.values.length > 0 ? (
        <section aria-labelledby="about-values" className="container-site section-space">
          <SectionHeader id="about-values" tag="What to expect" title="What you get with every order" />
          <RevealGroup as="ol" delay={0.3} stagger={0.1} className={cn("mt-15 grid grid-cols-1 gap-2 min-[50.625rem]:mt-20", columns)}>
            {about.values.map((value, index) => (
              <RevealItem as="li" key={`${value.title}-${index}`} className="flex min-w-0">
                {/* The home page's step card: a small gold mark, a fading rule, the title and a paragraph, with the glow at the foot. */}
                <GlowCard glow="foot" className="flex w-full min-w-0 flex-col px-6 py-8">
                  <StepDisc>{index + 1}</StepDisc>
                  <div aria-hidden="true" className="rule-fade-start mt-7 w-[86.7%]" />
                  <h3 className="text-item-title mt-8 break-anywhere text-fg">
                    <BlurText text={value.title} />
                  </h3>
                  {value.body ? <p className="mt-5 text-fg-80">{value.body}</p> : null}
                </GlowCard>
              </RevealItem>
            ))}
          </RevealGroup>
        </section>
      ) : null}

      <CtaBand
        id="about-next"
        heading="Order from the menu or ask for your own cake"
        body="Pick your date at checkout, or send us your idea and we will reply with a quotation."
        primary={{ href: "/shop", label: "Shop the menu" }}
        secondary={[
          { href: "/custom-order", label: "Request a custom cake" },
          { href: "/contact", label: "Contact us" },
        ]}
      />
    </MotionRoot>
  );
}
