import type { Metadata } from "next";
import Link from "next/link";
import { Images } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { GALLERY_TAGS, GALLERY_TAG_LABELS, listGallery, type GalleryTag } from "@/modules/content";
import { GalleryView, type GalleryPhoto } from "@/components/content/gallery-view";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { EmptyState } from "@/components/data/empty-state";
import { Button } from "@/components/ui/button";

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
    <>
      <PageIntro crumbs={pageCrumbs("Gallery", "/gallery")} eyebrow="Gallery" title="Cakes, tables and celebrations" intro={intro} />

      <section aria-labelledby="gallery-photos" className="container-page section-y-sm">
        <h2 id="gallery-photos" className="sr-only">
          {active ? `${GALLERY_TAG_LABELS[active]} photos` : "Photos"}
        </h2>

        {present.length > 1 ? (
          <nav aria-label="Filter photos" className="mb-8 sm:mb-10">
            <ul className="flex flex-wrap gap-2">
              {[null, ...present].map((tag) => {
                const current = tag === active;
                return (
                  <li key={tag ?? "all"}>
                    <Link
                      href={tag ? `/gallery?tag=${tag}` : "/gallery"}
                      scroll={false}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-11 items-center rounded-full border px-4 text-[0.9375rem] font-medium transition-colors duration-150 ease-brand",
                        current ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-espresso hover:border-espresso",
                      )}
                    >
                      {tag ? GALLERY_TAG_LABELS[tag] : "All photos"}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        {shown.length > 0 ? (
          <GalleryView key={active ?? "all"} items={shown} />
        ) : (
          <EmptyState
            icon={<Images />}
            title="No photos yet"
            description="We are putting the gallery together. In the meantime, every product page has photos of what we make."
            action={
              <>
                <Button asChild variant="secondary">
                  <Link href="/shop">Browse the menu</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/custom-order">Request a custom order</Link>
                </Button>
              </>
            }
          />
        )}
      </section>
    </>
  );
}
