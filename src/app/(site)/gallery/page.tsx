import type { Metadata } from "next";
import Link from "next/link";
import { Images } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { GALLERY_TAGS, GALLERY_TAG_LABELS, listGallery, type GalleryTag } from "@/modules/content";
import { CtaBand } from "@/components/content/cta-band";
import { GalleryView, type GalleryPhoto } from "@/components/content/gallery-view";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyNote } from "@/components/content/parts";
import { MotionRoot } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { GoldDot } from "@/components/noir/surface";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DESCRIPTION = `Cakes, celebrations, small chops and drinks from the ${SITE_NAME} kitchen.`;

function readTag(value: string | string[] | undefined): GalleryTag | null {
  return typeof value === "string" && (GALLERY_TAGS as readonly string[]).includes(value) ? (value as GalleryTag) : null;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const tag = readTag((await searchParams).tag);
  // A filtered view points at the full gallery and stays out of the index.
  return pageMetadata({ title: tag ? `Gallery: ${GALLERY_TAG_LABELS[tag]}` : "Gallery", description: DESCRIPTION, path: "/gallery", index: tag === null });
}

export default async function GalleryPage({ searchParams }: { searchParams: SearchParams }) {
  const requested = readTag((await searchParams).tag);
  const items = await listGallery({ publishedOnly: true });
  const present = GALLERY_TAGS.filter((tag) => items.some((item) => item.tag === tag));
  const active = requested && present.includes(requested) ? requested : null;
  const shown: GalleryPhoto[] = (active ? items.filter((item) => item.tag === active) : items).map(({ id, image, caption, tag, isSample }) => ({ id, image, caption, tag, isSample }));

  const intro = items.length === 0 ? DESCRIPTION : present.length > 1 ? "Browse by occasion, and open any photo for a closer look." : "Open any photo for a closer look.";

  return (
    <MotionRoot>
      <PageIntro crumbs={pageCrumbs("Gallery", "/gallery")} tag="Gallery" title="Photos of our cakes, small chops and drinks" intro={intro}>
        {present.length > 1 ? (
          <nav aria-label="Filter photos" className="mt-10 w-full">
            <ul className="flex flex-wrap justify-center gap-2.5">
              {[null, ...present].map((tag) => {
                const current = tag === active;
                return (
                  <li key={tag ?? "all"} className="max-w-full">
                    {/* The chosen filter has a gold rim, a lighter fill and a gold dot, so it does not rely on colour alone. */}
                    <Link
                      href={tag ? `/gallery?tag=${tag}` : "/gallery"}
                      scroll={false}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-12 max-w-full items-center gap-2 rounded-full border px-5 py-2 font-medium tracking-[-0.015em] break-anywhere transition-colors duration-200",
                        current ? "border-hair-gold-strong bg-noir-tile text-fg" : "border-hair-16 bg-fg/5 text-fg-80 hover:border-gold-shade",
                      )}
                    >
                      {current ? <GoldDot /> : null}
                      {tag ? GALLERY_TAG_LABELS[tag] : "All photos"}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </PageIntro>

      <section aria-labelledby="gallery-photos" className="container-site pt-14 min-[50.625rem]:pt-20">
        <h2 id="gallery-photos" className="sr-only">
          {active ? `${GALLERY_TAG_LABELS[active]} photos` : "Photos"}
        </h2>

        {shown.length > 0 ? (
          <GalleryView key={active ?? "all"} items={shown} />
        ) : (
          <EmptyNote
            className="mx-auto max-w-[48rem]"
            icon={<Images />}
            title="No photos yet"
            description="We are putting the gallery together. In the meantime, every product page has photos of what we make."
            action={
              <>
                <PillLink href="/shop">Browse the menu</PillLink>
                <PillLink href="/custom-order" variant="outline">
                  Request a custom cake
                </PillLink>
              </>
            }
          />
        )}
      </section>

      {shown.length > 0 ? (
        <CtaBand
          id="gallery-next"
          heading="Ask for a cake like one of these"
          body="Find a style you like and mention it when you send us your idea."
          primary={{ href: "/custom-order", label: "Request a custom cake" }}
          secondary={[{ href: "/shop", label: "Shop the menu" }]}
        />
      ) : null}
    </MotionRoot>
  );
}
