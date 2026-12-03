import Link from "next/link";
import { listCategories } from "@/modules/catalog";
import { ArrowLink } from "@/components/brand/arrow-button";
import { CategoryGlyph } from "@/components/brand/logo";

/** A category address that does not exist, or a category staff have switched off. */
export default async function CategoryNotFound() {
  const categories = await listCategories({ activeOnly: true });
  return (
    <section aria-labelledby="category-missing" className="container-narrow section-y flex flex-col items-center text-center">
      <p className="text-eyebrow text-champagne-ink">Not on the menu</p>
      <h1 id="category-missing" className="text-h1 mt-4 text-espresso">
        We could not find that category
      </h1>
      <p className="text-body-lg mt-5 max-w-[48ch] text-cocoa">It may have been renamed or taken off the menu. Everything we make right now is in the shop.</p>
      <div className="mt-8 flex w-full flex-col items-stretch xs:w-auto xs:items-center">
        <ArrowLink href="/shop" size="lg">
          Browse the shop
        </ArrowLink>
      </div>
      {categories.length > 0 ? (
        <nav aria-label="Shop categories" className="mt-10 w-full border-t border-line pt-8">
          <ul className="flex flex-wrap justify-center gap-2">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/shop/${category.slug}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-[0.9375rem] font-medium text-espresso transition-colors duration-150 ease-brand hover:border-espresso"
                >
                  <CategoryGlyph glyph={category.glyph} className="size-4" />
                  <span className="break-anywhere">{category.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}
