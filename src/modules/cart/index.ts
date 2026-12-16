import "server-only";
import { cookies } from "next/headers";
import { dateKeyAt } from "@/lib/dates";
import { AppError, errors } from "@/lib/result";
import { getCurrentUser } from "@/server/auth/session";
import { fromDoc, type CollectionMap } from "@/server/db/collections";
import { col, newId, toObjectId } from "@/server/db/mongo";
import { env } from "@/server/env";
import { arePendingAssets } from "@/server/media";
import { randomToken, sha256, shortId } from "@/server/request";
import { getProductById, getProductsByIds, type Product } from "@/modules/catalog";
import { canonicalSelections, computeTotals, priceLine, type LineResult } from "@/modules/pricing/engine";
import { countCustomerUses, evaluateCoupon, findCoupon, normaliseCode, type CouponEvaluation, type CouponRecord } from "@/modules/promotions";
import { getSettings } from "@/modules/settings";
import {
  EMPTY_CART,
  addToCartSchema,
  updateCartItemSchema,
  type AddToCartInput,
  type Cart,
  type CartItem,
  type CartLineView,
  type CartView,
  type CouponView,
  type Selection,
  type UpdateCartItemInput,
} from "@/modules/cart/types";

export * from "@/modules/cart/types";

/**
 * The cart (ARCHITECTURE §9.3). It stores selections only. Everything shown or charged is
 * computed here from the live catalogue each time the cart is read.
 */

type CartDoc = CollectionMap["carts"];

const CART_COOKIE = "jhoko_cart";
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const USER_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_LINES = 60;

export type CartIdentity = { userId: string | null; email: string | null; guestToken: string | null };

/** Who is asking: the signed-in account and/or the guest cart cookie. */
export async function cartIdentity(): Promise<CartIdentity> {
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  const token = jar.get(CART_COOKIE)?.value ?? null;
  return { userId: user?.id ?? null, email: user?.email ?? null, guestToken: token && /^[A-Za-z0-9_-]{20,80}$/.test(token) ? token : null };
}

async function setGuestCookie(token: string): Promise<void> {
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
    maxAge: GUEST_TTL_MS / 1000,
  });
}

async function clearGuestCookie(): Promise<void> {
  try {
    (await cookies()).delete(CART_COOKIE);
  } catch {
    // Cookies can only be changed in Server Actions and Route Handlers. During rendering the
    // stale cookie is harmless: its cart document no longer exists.
  }
}

// ─────────────────────────────── Merging ───────────────────────────────

function sameConfiguration(a: CartItem, b: Pick<CartItem, "productId" | "variantId" | "selections" | "note">): boolean {
  return a.productId === b.productId && a.variantId === b.variantId && a.note.trim() === b.note.trim() && canonicalSelections(a.selections) === canonicalSelections(b.selections);
}

/**
 * Combines a guest cart into an account cart (ARCHITECTURE §9.3): identical configurations add
 * their quantities, capped at each product's maximum; everything else is appended.
 */
export function mergeItems(target: CartItem[], source: CartItem[], maxQtyByProduct: ReadonlyMap<string, number>): CartItem[] {
  const merged = target.map((item) => ({ ...item }));
  for (const incoming of source) {
    const match = merged.find((item) => sameConfiguration(item, incoming));
    const cap = maxQtyByProduct.get(incoming.productId) ?? 10000;
    if (match) {
      match.quantity = Math.min(cap, match.quantity + incoming.quantity);
    } else if (merged.length < MAX_LINES) {
      merged.push({ ...incoming, quantity: Math.min(cap, incoming.quantity) });
    }
  }
  return merged;
}

// ─────────────────────────────── Loading ───────────────────────────────

async function loadCart(identity: CartIdentity): Promise<Cart | null> {
  const carts = await col("carts");

  if (identity.userId) {
    const userCart = await carts.findOne({ userId: identity.userId });
    const guestCart = identity.guestToken ? await carts.findOne({ guestTokenHash: sha256(identity.guestToken), userId: null }) : null;

    if (guestCart && guestCart.items.length > 0) {
      const products = await getProductsByIds(guestCart.items.map((item) => item.productId));
      const caps = new Map([...products].map(([id, product]) => [id, product.availability.maxQty]));
      const items = mergeItems(userCart?.items ?? [], guestCart.items, caps);
      const now = new Date();
      const result = await carts.findOneAndUpdate(
        { userId: identity.userId },
        {
          $set: { items, couponCode: userCart?.couponCode ?? guestCart.couponCode ?? null, updatedAt: now, expiresAt: new Date(now.getTime() + USER_TTL_MS) },
          $setOnInsert: { _id: newId(), userId: identity.userId, guestTokenHash: null, createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );
      await carts.deleteOne({ _id: guestCart._id });
      await clearGuestCookie();
      return result ? (fromDoc(result) as Cart) : null;
    }
    if (guestCart) await carts.deleteOne({ _id: guestCart._id });
    return userCart ? (fromDoc(userCart) as Cart) : null;
  }

  if (identity.guestToken) {
    const guestCart = await carts.findOne({ guestTokenHash: sha256(identity.guestToken), userId: null });
    return guestCart ? (fromDoc(guestCart) as Cart) : null;
  }
  return null;
}

/** Saves the cart's items, creating the cart (and the guest cookie) on first use. Only call from Server Actions. */
async function saveItems(identity: CartIdentity, existing: Cart | null, items: CartItem[], couponCode?: string | null): Promise<void> {
  const carts = await col("carts");
  const now = new Date();
  if (existing) {
    const ttl = existing.userId ? USER_TTL_MS : GUEST_TTL_MS;
    await carts.updateOne(
      { _id: toObjectId(existing.id)! },
      { $set: { items, updatedAt: now, expiresAt: new Date(now.getTime() + ttl), ...(couponCode !== undefined ? { couponCode } : {}) } },
    );
    return;
  }
  if (identity.userId) {
    const doc: CartDoc = { _id: newId(), userId: identity.userId, guestTokenHash: null, items, couponCode: couponCode ?? null, createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + USER_TTL_MS) };
    await carts.updateOne({ userId: identity.userId }, { $setOnInsert: doc }, { upsert: true });
    return;
  }
  const token = randomToken(32);
  const doc: CartDoc = { _id: newId(), userId: null, guestTokenHash: sha256(token), items, couponCode: couponCode ?? null, createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + GUEST_TTL_MS) };
  await carts.insertOne(doc);
  await setGuestCookie(token);
}

// ─────────────────────────────── Pricing a cart ───────────────────────────────

export type ResolvedLine = {
  item: CartItem;
  product: Product | null;
  result: LineResult | null;
  view: CartLineView;
};

export type ResolvedCart = {
  cart: Cart | null;
  lines: ResolvedLine[];
  /** Lines that can be bought, in cart order. Checkout turns exactly these into order items. */
  purchasable: (ResolvedLine & { product: Product; result: Extract<LineResult, { ok: true }> })[];
  coupon: CouponRecord | null;
  couponEvaluation: CouponEvaluation | null;
  view: CartView;
};

function lineView(item: CartItem, product: Product | null, result: LineResult | null): CartLineView {
  const priced = result ? (result.ok ? result.line : result.partial) : null;
  const unitPrice = priced?.unitPrice ?? 0;
  const issue = !product
    ? { code: "product_unavailable" as const, message: "This product is no longer available." }
    : result && !result.ok
      ? { code: result.error.code, message: result.error.message }
      : null;
  return {
    id: item.id,
    productId: item.productId,
    slug: product && product.status === "published" ? product.slug : null,
    name: product?.name ?? "Unavailable product",
    productType: product?.type ?? null,
    categoryName: product?.categoryName ?? null,
    image: product?.images[0] ?? null,
    variantId: item.variantId,
    variantLabel: priced?.variant.label ?? null,
    selections: priced?.selections ?? [],
    rawSelections: item.selections,
    quantity: item.quantity,
    note: item.note,
    minQty: product?.availability.minQty ?? 1,
    maxQty: product?.availability.maxQty ?? item.quantity,
    qtyStep: product?.availability.qtyStep ?? 1,
    unitBasePrice: priced?.unitBasePrice ?? 0,
    unitOptionsTotal: priced?.unitOptionsTotal ?? 0,
    unitPrice,
    lineTotal: priced ? priced.unitPrice * item.quantity : 0,
    leadTimeHours: product?.availability.leadTimeHours ?? 0,
    sameDayEligible: product?.availability.sameDayEligible ?? false,
    allowsPickup: product?.fulfilment.pickup ?? true,
    allowsDelivery: product?.fulfilment.delivery ?? true,
    issue,
    priceChangedFrom: !issue && item.seenUnitPrice !== undefined && item.seenUnitPrice !== unitPrice ? item.seenUnitPrice : null,
  };
}

export type ResolveOptions = {
  now?: Date;
  /** Delivery fee to include in the totals; null or omitted when fulfilment is not chosen yet. */
  deliveryFee?: number | null;
  /** Used for per-customer coupon limits. */
  identity?: { userId: string | null; email: string | null };
};

/** Validates and prices every line against the live catalogue, applies the coupon, and totals the cart. */
export async function resolveCart(cart: Cart | null, options: ResolveOptions = {}): Promise<ResolvedCart> {
  if (!cart || cart.items.length === 0) {
    return { cart, lines: [], purchasable: [], coupon: null, couponEvaluation: null, view: { ...EMPTY_CART, id: cart?.id ?? null } };
  }
  const now = options.now ?? new Date();
  const today = dateKeyAt(now);
  const [products, tax] = await Promise.all([getProductsByIds(cart.items.map((item) => item.productId)), getSettings("tax")]);

  // Stock is shared between lines of the same variant: track what earlier lines have claimed.
  const claimed = new Map<string, number>();
  const lines: ResolvedLine[] = cart.items.map((item) => {
    const product = products.get(item.productId) ?? null;
    if (!product) return { item, product: null, result: null, view: lineView(item, null, null) };
    let result = priceLine(product, item.variantId, item.selections, item.quantity, { today });
    if (result.ok && product.availability.mode === "stocked") {
      const key = `${product.id}:${item.variantId}`;
      const already = claimed.get(key) ?? 0;
      if (already + item.quantity > result.line.variant.stock) {
        const left = Math.max(0, result.line.variant.stock - already);
        result = { ok: false, error: { code: "out_of_stock", message: left > 0 ? `Only ${left} more left in stock.` : "No more of this item is left in stock." }, partial: result.line };
      } else {
        claimed.set(key, already + item.quantity);
      }
    }
    return { item, product, result, view: lineView(item, product, result) };
  });

  const purchasable = lines.filter((line): line is ResolvedCart["purchasable"][number] => Boolean(line.product && line.result?.ok));

  let coupon: CouponRecord | null = null;
  let couponEvaluation: CouponEvaluation | null = null;
  let couponView: CouponView | null = null;
  if (cart.couponCode) {
    coupon = await findCoupon(cart.couponCode);
    if (!coupon) {
      couponView = { code: cart.couponCode, description: "", problem: "This code is no longer valid.", discount: 0, freeDelivery: false };
    } else {
      const customerUses = await countCustomerUses(coupon.id, { userId: options.identity?.userId ?? cart.userId, email: options.identity?.email ?? null });
      couponEvaluation = evaluateCoupon(
        coupon,
        purchasable.map((line) => ({ lineTotal: line.result.line.lineTotal, productId: line.product.id, categoryId: line.product.categoryId })),
        { now, customerUses },
      );
      couponView = couponEvaluation.ok
        ? { code: coupon.code, description: coupon.description, problem: null, discount: couponEvaluation.discount, freeDelivery: couponEvaluation.freeDelivery }
        : { code: coupon.code, description: coupon.description, problem: couponEvaluation.problem, discount: 0, freeDelivery: false };
    }
  }

  const applied = couponEvaluation?.ok ? couponEvaluation : null;
  const totals = computeTotals({
    lineTotals: purchasable.map((line) => line.result.line.lineTotal),
    discountEligible: applied ? applied.eligible : purchasable.map(() => false),
    discount: applied?.discount ?? 0,
    deliveryFee: options.deliveryFee === undefined ? null : options.deliveryFee,
    tax,
  });

  const hasIssues = lines.some((line) => line.view.issue !== null);
  const view: CartView = {
    id: cart.id,
    lines: lines.map((line) => line.view),
    itemCount: purchasable.reduce((total, line) => total + line.item.quantity, 0),
    totals: {
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      deliveryFee: totals.deliveryFee,
      taxTotal: totals.taxTotal,
      taxIncluded: totals.taxIncluded,
      taxLabel: totals.taxLabel,
      total: totals.total,
    },
    coupon: couponView,
    hasIssues,
    canCheckout: purchasable.length > 0 && !hasIssues,
    maxLeadTimeHours: purchasable.reduce((longest, line) => Math.max(longest, line.product.availability.leadTimeHours), 0),
  };

  return { cart, lines, purchasable, coupon, couponEvaluation, view };
}

// ─────────────────────────────── Public API ───────────────────────────────

/** The current visitor's cart, validated and priced. Safe to call while rendering. */
export async function getCartView(options: Pick<ResolveOptions, "deliveryFee"> = {}): Promise<CartView> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  return (await resolveCart(cart, { ...options, identity })).view;
}

/** The current visitor's cart with everything checkout needs. */
export async function getResolvedCart(options: ResolveOptions = {}): Promise<ResolvedCart & { identity: CartIdentity }> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  return { ...(await resolveCart(cart, { ...options, identity: options.identity ?? identity })), identity };
}

/** Number of units in the cart, without pricing. Cheap enough for the header badge. */
export async function getCartCount(): Promise<number> {
  const identity = await cartIdentity();
  if (!identity.userId && !identity.guestToken) return 0;
  const cart = await loadCart(identity);
  return cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;
}

function assertOk(result: LineResult): asserts result is Extract<LineResult, { ok: true }> {
  if (!result.ok) throw new AppError(result.error.code, result.error.message, { details: result.error.groupId ? { groupId: result.error.groupId } : undefined });
}

const assetKey = (asset: { provider: string; publicId: string }) => `${asset.provider}:${asset.publicId}`;

/**
 * Reference photos must be uploads this server verified as "cart-reference" (ARCHITECTURE §13.3).
 * Photos already in this cart were checked when they were added; checkout claims them for the order.
 */
async function assertReferencePhotos(selections: Selection[], cart: Cart | null): Promise<void> {
  const inCart = new Set(cart?.items.flatMap((item) => item.selections.flatMap((selection) => (selection.assets ?? []).map(assetKey))) ?? []);
  const added = selections.flatMap((selection) => selection.assets ?? []).filter((asset) => !inCart.has(assetKey(asset)));
  if (!(await arePendingAssets(added, "cart-reference"))) {
    throw new AppError("upload_invalid", "One of your photos could not be verified. Please remove it and upload it again.");
  }
}

export async function addToCart(input: AddToCartInput): Promise<CartView> {
  const data = addToCartSchema.parse(input);
  const identity = await cartIdentity();
  const [cart, product] = await Promise.all([loadCart(identity), getProductById(data.productId)]);
  if (!product) throw errors.notFound("That product");

  const today = dateKeyAt(new Date());
  const items = cart ? cart.items.map((item) => ({ ...item })) : [];
  const candidate = { productId: data.productId, variantId: data.variantId, selections: data.selections, note: data.note };
  const existing = items.find((item) => sameConfiguration(item, candidate));
  // Everything of this variant already in the cart counts towards stock.
  const sameVariantElsewhere = items.filter((item) => item !== existing && item.productId === data.productId && item.variantId === data.variantId).reduce((total, item) => total + item.quantity, 0);
  const quantity = (existing?.quantity ?? 0) + data.quantity;

  const result = priceLine(product, data.variantId, data.selections, quantity, { today, checkStock: false });
  assertOk(result);
  await assertReferencePhotos(data.selections, cart);
  if (product.availability.mode === "stocked" && quantity + sameVariantElsewhere > result.line.variant.stock) {
    const left = Math.max(0, result.line.variant.stock - sameVariantElsewhere - (existing?.quantity ?? 0));
    throw new AppError("out_of_stock", left > 0 ? `Only ${left} more left in stock.` : (existing ? "You already have all the remaining stock in your cart." : "This item is sold out."));
  }

  if (existing) {
    existing.quantity = quantity;
    existing.seenUnitPrice = result.line.unitPrice;
  } else {
    if (items.length >= MAX_LINES) throw new AppError("cart_full", "Your cart is full. Please remove an item or check out first.");
    items.push({ id: shortId(12), ...candidate, quantity, seenUnitPrice: result.line.unitPrice, addedAt: new Date() });
  }
  await saveItems(identity, cart, items);
  return getCartView();
}

export async function updateCartItem(input: UpdateCartItemInput): Promise<CartView> {
  const data = updateCartItemSchema.parse(input);
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  const current = cart?.items.find((item) => item.id === data.itemId);
  if (!cart || !current) throw errors.notFound("That cart item");
  const product = await getProductById(current.productId);
  if (!product) throw new AppError("product_unavailable", "This product is no longer available. Please remove it from your cart.");

  const next: CartItem = {
    ...current,
    variantId: data.variantId ?? current.variantId,
    selections: data.selections ?? current.selections,
    quantity: data.quantity ?? current.quantity,
    note: data.note ?? current.note,
  };
  const others = cart.items.filter((item) => item.id !== current.id);
  const sameVariantElsewhere = others.filter((item) => item.productId === next.productId && item.variantId === next.variantId).reduce((total, item) => total + item.quantity, 0);
  const result = priceLine(product, next.variantId, next.selections, next.quantity, { today: dateKeyAt(new Date()), checkStock: false });
  assertOk(result);
  if (data.selections) await assertReferencePhotos(data.selections, cart);
  if (product.availability.mode === "stocked" && next.quantity + sameVariantElsewhere > result.line.variant.stock) {
    const left = Math.max(0, result.line.variant.stock - sameVariantElsewhere);
    throw new AppError("out_of_stock", left > 0 ? `Only ${left} left in stock.` : "This item is sold out.");
  }
  next.seenUnitPrice = result.line.unitPrice;

  // If the edit makes this line identical to another, fold them together.
  const twin = others.find((item) => sameConfiguration(item, next));
  let items: CartItem[];
  if (twin) {
    const combined = Math.min(product.availability.maxQty, twin.quantity + next.quantity);
    items = others.map((item) => (item.id === twin.id ? { ...item, quantity: combined, seenUnitPrice: result.line.unitPrice } : item));
  } else {
    items = cart.items.map((item) => (item.id === current.id ? next : item));
  }
  await saveItems(identity, cart, items);
  return getCartView();
}

export async function removeCartItem(itemId: string): Promise<CartView> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  if (!cart) return EMPTY_CART;
  await saveItems(identity, cart, cart.items.filter((item) => item.id !== itemId));
  return getCartView();
}

/** Records the current unit prices as seen, clearing "price changed" notices. */
export async function acknowledgePriceChanges(): Promise<CartView> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  if (!cart) return EMPTY_CART;
  const resolved = await resolveCart(cart, { identity });
  const seen = new Map(resolved.lines.map((line) => [line.item.id, line.view.unitPrice]));
  await saveItems(identity, cart, cart.items.map((item) => ({ ...item, seenUnitPrice: seen.get(item.id) ?? item.seenUnitPrice })));
  return getCartView();
}

export async function applyCoupon(code: string): Promise<CartView> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  if (!cart || cart.items.length === 0) throw new AppError("cart_empty", "Add something to your cart before applying a code.");
  const coupon = await findCoupon(code);
  // The same message whether the code is unknown or malformed, so codes cannot be probed.
  if (!coupon) throw new AppError("coupon_invalid", "That promo code is not valid.");
  const resolved = await resolveCart({ ...cart, couponCode: coupon.code }, { identity });
  if (!resolved.couponEvaluation?.ok) {
    throw new AppError("coupon_invalid", resolved.couponEvaluation?.problem ?? "That promo code is not valid.");
  }
  await saveItems(identity, cart, cart.items, normaliseCode(coupon.code));
  return getCartView();
}

export async function removeCoupon(): Promise<CartView> {
  const identity = await cartIdentity();
  const cart = await loadCart(identity);
  if (!cart) return EMPTY_CART;
  await saveItems(identity, cart, cart.items, null);
  return getCartView();
}

/** Empties a cart by id once its order is paid. Called from the outbox; safe to repeat. */
export async function clearCartById(cartId: string): Promise<void> {
  const objectId = toObjectId(cartId);
  if (!objectId) return;
  await (await col("carts")).updateOne({ _id: objectId }, { $set: { items: [], couponCode: null, updatedAt: new Date() } });
}
