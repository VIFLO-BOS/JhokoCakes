import Link from "next/link";
import { listCategories } from "@/modules/catalog";
import { CategoryGlyph } from "@/components/brand/logo";
import { PillLink } from "@/components/noir/pill-button";
import { TagPill } from "@/components/noir/tag-pill";
import { TitleGlow } from "@/components/shop/shop-parts";

/** A category address that does not exist, or a category staff have switched off. */
export default async function CategoryNotFound() {
  const categories = await listCategories({ activeOnly: true });
  return (
    <section aria-labelledby="category-missing" className="relative">
      <TitleGlow />
      <div className="relative container-site-narrow flex flex-col items-center pt-16 pb-8 text-center min-[50.625rem]:pt-24">
        <TagPill className="mb-8">Not on the menu</TagPill>
        <h1 id="category-missing" className="max-w-full text-section text-fg">
          We could not find that category
        </h1>
        <p className="mt-10 max-w-[42rem] text-lead text-fg-60">It may have been renamed or taken off the menu. Everything we make right now is in the shop.</p>
        <div className="mt-10 flex w-full flex-col items-stretch xs:w-auto xs:items-center">
          <PillLink href="/shop">See the full menu</PillLink>
        </div>
        {categories.length > 0 ? (
          <nav aria-label="Shop categories" className="mt-14 w-full">
            <div aria-hidden="true" className="rule-fade" />
            <ul className="flex flex-wrap justify-center gap-2 pt-8">
              {categories.map((category) => (
                <li key={category.id} className="max-w-full">
                  <Link href={`/shop/${category.slug}`} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-hair-16 bg-hair-05 px-4 text-fg-80 transition-colors duration-200 hover:border-gold-shade hover:text-fg">
                    <CategoryGlyph glyph={category.glyph} className="size-4 shrink-0" />
                    <span className="min-w-0 break-anywhere">{category.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </section>
  );
}
