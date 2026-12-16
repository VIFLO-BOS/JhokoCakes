import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { requireUser } from "@/server/auth/session";
import { getWishlist, getWishlistIds } from "@/modules/customers";
import { HiddenWishlistItems, RemoveFromWishlist } from "@/components/account/wishlist-controls";
import { ArrowLink } from "@/components/brand/arrow-button";
import { EmptyState } from "@/components/data/empty-state";
import { PageHeader } from "@/components/data/page-header";
import { ProductCard, ProductGrid } from "@/components/product/product-card";

export const metadata: Metadata = { title: "Wishlist" };

/** Products the customer saved, newest first, as product cards with a way to remove each. */
export default async function AccountWishlistPage() {
  const user = await requireUser("/account/wishlist");
  const [products, savedIds] = await Promise.all([getWishlist(user.id), getWishlistIds(user.id)]);
  const shown = new Set(products.map((product) => product.id));
  const hidden = savedIds.filter((id) => !shown.has(id));

  return (
    <div className="min-w-0">
      <PageHeader
        title="Wishlist"
        description="Cakes and treats you saved for later. Save more with the heart on any product page."
        actions={products.length ? <ArrowLink href="/shop">Keep browsing</ArrowLink> : undefined}
      />

      {hidden.length ? <HiddenWishlistItems productIds={hidden} /> : null}

      {products.length ? (
        <>
          <p className="mt-4 mb-4 text-sm text-muted">
            {products.length.toLocaleString("en-NG")} saved {products.length === 1 ? "product" : "products"}
          </p>
          <ProductGrid dense>
            {products.map((product) => (
              <div key={product.id} className="flex min-w-0 flex-col gap-1.5">
                <ProductCard product={product} headingLevel="h2" sizes="(min-width: 1280px) 300px, (min-width: 1024px) 34vw, (min-width: 480px) 46vw, 94vw" className="flex-1" />
                <RemoveFromWishlist productId={product.id} name={product.name} />
              </div>
            ))}
          </ProductGrid>
        </>
      ) : (
        <EmptyState
          className={hidden.length ? "mt-4" : undefined}
          icon={<Heart />}
          title="Your wishlist is empty"
          description="Tap the heart on any product to save it here for later."
          action={<ArrowLink href="/shop">Browse the shop</ArrowLink>}
        />
      )}
    </div>
  );
}
