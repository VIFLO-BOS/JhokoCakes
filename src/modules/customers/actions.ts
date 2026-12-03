"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { prisma } from "@/server/db/prisma";
import { RATE_LIMITS } from "@/server/rate-limit";
import { deleteAddress, markNotificationsRead, removeFromWishlist, saveAddress, setDefaultAddress, toggleWishlist, updateProfile } from "@/modules/customers";
import { addressInputSchema, profileInputSchema } from "@/modules/customers/types";
import { reviewInputSchema } from "@/modules/reviews/types";
import { submitReview } from "@/modules/reviews";

/**
 * Account actions. Every one acts on the signed-in customer's own data: the account id always
 * comes from the session, never from the request.
 */

export const saveProfile = action({ name: "account.saveProfile", access: "user", input: profileInputSchema, rateLimit: RATE_LIMITS.cartWrite }, async ({ input, user }) => {
  if (input.name !== user.name) await prisma.user.update({ where: { id: user.id }, data: { name: input.name } });
  await updateProfile(user.id, { phone: input.phone, marketingOptIn: input.marketingOptIn });
  return { saved: true };
});

export const saveMyAddress = action(
  { name: "account.saveAddress", access: "user", input: z.object({ addressId: z.string().max(40).nullable().default(null), address: addressInputSchema }), rateLimit: RATE_LIMITS.cartWrite },
  async ({ input, user }) => saveAddress(user.id, input.addressId, input.address),
);

export const deleteMyAddress = action({ name: "account.deleteAddress", access: "user", input: z.object({ addressId: z.string().min(1).max(40) }) }, async ({ input, user }) => {
  await deleteAddress(user.id, input.addressId);
  return { deleted: true };
});

export const makeDefaultAddress = action({ name: "account.defaultAddress", access: "user", input: z.object({ addressId: z.string().min(1).max(40) }) }, async ({ input, user }) => {
  await setDefaultAddress(user.id, input.addressId);
  return { saved: true };
});

/** Adds or removes a product from the wishlist. Returns whether it is now saved. */
export const toggleWishlistItem = action({ name: "account.toggleWishlist", access: "user", input: z.object({ productId: z.string().regex(/^[a-f0-9]{24}$/i) }), rateLimit: RATE_LIMITS.cartWrite }, async ({ input, user }) => ({
  saved: await toggleWishlist(user.id, input.productId),
}));

export const removeWishlistItem = action({ name: "account.removeWishlist", access: "user", input: z.object({ productId: z.string().regex(/^[a-f0-9]{24}$/i) }) }, async ({ input, user }) => {
  await removeFromWishlist(user.id, input.productId);
  return { removed: true };
});

/** Marks the given notifications as read, or all of them when no ids are given. */
export const markNotifications = action({ name: "account.markNotifications", access: "user", input: z.object({ ids: z.array(z.string().max(40)).max(100).optional() }) }, async ({ input, user }) => {
  await markNotificationsRead(user.id, input.ids);
  return { done: true };
});

export const saveReview = action({ name: "account.saveReview", access: "user", input: reviewInputSchema, rateLimit: RATE_LIMITS.review }, async ({ input, user }) => {
  const review = await submitReview({ id: user.id, name: user.name }, input);
  return { id: review.id, status: review.status };
});
