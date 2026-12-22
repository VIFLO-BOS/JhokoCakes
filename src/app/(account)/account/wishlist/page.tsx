import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { requireUser } from "@/server/auth/session";
import { getWishlist, getWishlistIds } from "@/modules/customers";
import { ACCOUNT_NOTE, AccountHeader } from "@/components/account/account-header";
import { HiddenWishlistItems, RemoveFromWishlist } from "@/components/account/wishlist-controls";
import { EmptyState } from "@/components/data/empty-state";
import { PillLink } from "@/components/noir/pill-button";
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
      <AccountHeader
        title="Wishlist"
        lead="Products you saved for later. Save more with the heart on any product."
        actions={
          products.length ? (
            <PillLink href="/shop" variant="outline">
              Keep browsing
            </PillLink>
          ) : undefined
        }
      />

      {hidden.length ? <HiddenWishlistItems productIds={hidden} /> : null}

      {products.length ? (
        <>
          <p className={`${ACCOUNT_NOTE} mt-4 mb-4`}>
            {products.length.toLocaleString("en-NG")} saved {products.length === 1 ? "product" : "products"}
          </p>
          <ProductGrid>
            {products.map((product) => (
              <div key={product.id} className="flex min-w-0 flex-col gap-1.5">
                <ProductCard product={product} headingLevel="h2" sizes="(min-width: 1440px) 300px, (min-width: 1024px) 24vw, (min-width: 480px) 46vw, 94vw" className="flex-1" />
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
          action={<PillLink href="/shop">Browse the shop</PillLink>}
        />
      )}
    </div>
  );
}
