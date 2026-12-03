"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { getLiveStock } from "@/modules/catalog";
import { getWishlistIds } from "@/modules/customers";

/**
 * Public catalogue actions.
 *
 * Product pages are served from cache, so anything that depends on who is looking, or on
 * stock at this very moment, is fetched by the browser after the page loads.
 */

export type ProductViewerState = {
  signedIn: boolean;
  /** True when the product is on the signed-in visitor's wishlist. */
  wished: boolean;
  /** Units left per variant id right now. Null when the product does not track stock. */
  stock: Record<string, number> | null;
};

export const getProductViewerState = action(
  { name: "catalog.viewerState", access: "public", input: z.object({ productId: z.string().regex(/^[a-f0-9]{24}$/i) }) },
  async ({ input, user }): Promise<ProductViewerState> => {
    // `user` is the session's own account (the action wrapper reads it with getCurrentUser), never an id from the request.
    const [wishlist, stock] = await Promise.all([user ? getWishlistIds(user.id) : Promise.resolve<string[]>([]), getLiveStock(input.productId)]);
    return { signedIn: Boolean(user), wished: wishlist.includes(input.productId), stock };
  },
);
