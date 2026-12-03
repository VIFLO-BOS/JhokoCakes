"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { dateKeyAt, type DateKey } from "@/lib/dates";
import { addItem, getCart, updateItem } from "@/modules/cart/actions";
import type { Selection } from "@/modules/cart/types";
import { getProductViewerState, type ProductViewerState } from "@/modules/catalog/actions";
import type { OptionGroup, Product, Variant } from "@/modules/catalog/types";
import { toggleWishlistItem } from "@/modules/customers/actions";
import { applicableGroups, defaultSelections, priceLine, type LineError, type PricedLine } from "@/modules/pricing/engine";
import { useCart } from "@/components/cart/cart-context";
import { availabilityStatus, type AvailabilityStatus } from "@/components/product/availability";

/**
 * Everything on a product page that depends on the visitor: the configuration being built,
 * its previewed price, live stock, the wishlist heart, and cart-edit mode.
 *
 * The page itself is served from cache, so this state starts from the product's defaults and
 * is completed in the browser. Prices shown here are a preview from the shared pricing engine;
 * the server prices the line again when it is added.
 */

type EditState = { status: "none" } | { status: "loading"; itemId: string } | { status: "ready"; itemId: string } | { status: "missing" };

type Problem = { message: string; groupId?: string };

type BuyContextValue = {
  product: Product;
  /** Active variants, in the order staff arranged them. */
  variants: Variant[];
  variant: Variant | null;
  groups: OptionGroup[];
  selections: Selection[];
  quantity: number;
  note: string;
  /** Highest quantity the stepper allows: the product's limit, or the stock left if that is lower. */
  maxQuantity: number;
  /** Best-effort price of the current configuration. Null only when the product cannot be priced at all. */
  priced: PricedLine | null;
  status: AvailabilityStatus;
  liveStock: Record<string, number> | null;
  /** The problem to show, once the visitor has tried to add: beside its group when `groupId` is set. */
  problem: Problem | null;
  edit: EditState;
  pending: boolean;
  wished: boolean;
  wishPending: boolean;
  chooseVariant: (variantId: string) => void;
  setSelection: (groupId: string, value: Omit<Selection, "groupId">) => void;
  setQuantity: (quantity: number) => void;
  setNote: (note: string) => void;
  submit: () => void;
  toggleWish: () => void;
};

const BuyContext = createContext<BuyContextValue | null>(null);

export function useBuy(): BuyContextValue {
  const value = useContext(BuyContext);
  if (!value) throw new Error("useBuy must be used inside <ProductBuyProvider>");
  return value;
}

/** Answers for the groups that apply, without empty ones, in the shape the cart stores. */
function cleanSelections(selections: Selection[], groups: OptionGroup[]): Selection[] {
  const cleaned: Selection[] = [];
  for (const group of groups) {
    const selection = selections.find((candidate) => candidate.groupId === group.id);
    if (!selection) continue;
    const text = selection.text?.trim();
    if (selection.choiceIds?.length) cleaned.push({ groupId: group.id, choiceIds: selection.choiceIds });
    else if (text) cleaned.push({ groupId: group.id, text });
    else if (selection.number !== undefined) cleaned.push({ groupId: group.id, number: selection.number });
    else if (selection.assets?.length) cleaned.push({ groupId: group.id, assets: selection.assets.map(({ provider, publicId, width, height }) => ({ provider, publicId, width, height })) });
  }
  return cleaned;
}

/** The id of the element that holds an option group, for scrolling to its message. */
export function optionGroupElementId(groupId: string): string {
  return `option-${groupId}`;
}

export const BUY_PROBLEM_ID = "buy-problem";

function showProblem(groupId: string | undefined) {
  // After React has painted the message.
  window.requestAnimationFrame(() => {
    const element = document.getElementById(groupId ? optionGroupElementId(groupId) : BUY_PROBLEM_ID);
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    element.querySelector<HTMLElement>("input:not([type=file]):not(:disabled), textarea, button:not(:disabled)")?.focus({ preventScroll: true });
  });
}

type ProviderProps = {
  product: Product;
  /** The business date when the page was rendered, so the first paint matches the server's. */
  today: DateKey;
  children: ReactNode;
};

export function ProductBuyProvider({ product, today: initialToday, children }: ProviderProps) {
  const router = useRouter();
  const cart = useCart();
  const variants = useMemo(() => product.variants.filter((candidate) => candidate.isActive), [product]);
  const startVariant = variants.find((candidate) => candidate.isDefault) ?? variants[0] ?? null;

  const [variantId, setVariantId] = useState<string | null>(startVariant?.id ?? null);
  const [selections, setSelections] = useState<Selection[]>(() => (startVariant ? defaultSelections(product, startVariant.id) : []));
  const [quantity, setQuantity] = useState(product.availability.minQty);
  const [note, setNote] = useState("");
  const [today, setToday] = useState(initialToday);
  const [viewer, setViewer] = useState<ProductViewerState | null>(null);
  const [edit, setEdit] = useState<EditState>({ status: "none" });
  const [attempted, setAttempted] = useState(false);
  const [serverProblem, setServerProblem] = useState<Problem | null>(null);
  const [pending, startSubmit] = useTransition();
  const [wishPending, startWish] = useTransition();

  const loginHref = `/login?next=${encodeURIComponent(`/product/${product.slug}`)}`;

  // The page may have been rendered up to an hour ago; use the visitor's "today" for seasonal checks.
  useEffect(() => setToday(dateKeyAt(new Date())), []);

  // Who is looking, and how much is left right now.
  useEffect(() => {
    let cancelled = false;
    void getProductViewerState({ productId: product.id }).then((result) => {
      if (!cancelled && result.ok) setViewer(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  // Arriving from the cart with ?edit=<line id>: start from that line's choices.
  useEffect(() => {
    const itemId = new URLSearchParams(window.location.search).get("edit");
    if (!itemId || product.quoteOnly) return;
    let cancelled = false;
    setEdit({ status: "loading", itemId });
    void getCart().then((result) => {
      if (cancelled) return;
      const line = result.ok ? result.data.lines.find((candidate) => candidate.id === itemId && candidate.productId === product.id) : undefined;
      if (!line) {
        setEdit({ status: "missing" });
        return;
      }
      const stillOffered = product.variants.some((candidate) => candidate.id === line.variantId && candidate.isActive);
      if (stillOffered) setVariantId(line.variantId);
      setSelections(line.rawSelections);
      setQuantity(line.quantity);
      setNote(line.note);
      // A line with a problem is here to be fixed: show what needs attention straight away.
      if (line.issue || !stillOffered) setAttempted(true);
      setEdit({ status: "ready", itemId });
    });
    return () => {
      cancelled = true;
    };
  }, [product]);

  const liveStock = viewer?.stock ?? null;
  const liveProduct = useMemo<Product>(
    () => (liveStock ? { ...product, variants: product.variants.map((candidate) => ({ ...candidate, stock: liveStock[candidate.id] ?? candidate.stock })) } : product),
    [product, liveStock],
  );
  const variant = variants.find((candidate) => candidate.id === variantId) ?? null;
  const groups = useMemo(() => (variantId ? applicableGroups(product, variantId) : []), [product, variantId]);
  const cleaned = useMemo(() => cleanSelections(selections, groups), [selections, groups]);
  const result = useMemo(() => (variantId ? priceLine(liveProduct, variantId, cleaned, quantity, { today }) : null), [liveProduct, variantId, cleaned, quantity, today]);
  const status = useMemo(() => availabilityStatus(product, variant, today, liveStock), [product, variant, today, liveStock]);

  const priced = result ? (result.ok ? result.line : result.partial) : null;
  const localError: LineError | null = result && !result.ok ? result.error : null;
  const { minQty, maxQty } = product.availability;
  const maxQuantity = status.stock !== null && status.stock >= minQty ? Math.min(maxQty, status.stock) : maxQty;

  const { qtyStep } = product.availability;
  // Live stock (or another size) can allow fewer than the quantity chosen: bring it down to the highest allowed step.
  useEffect(() => {
    if (quantity > maxQuantity && maxQuantity >= minQty) setQuantity(minQty + Math.floor((maxQuantity - minQty) / qtyStep) * qtyStep);
  }, [quantity, maxQuantity, minQty, qtyStep]);

  const problem: Problem | null = serverProblem ?? (attempted && localError ? { message: localError.message, groupId: localError.groupId } : null);

  const chooseVariant = useCallback(
    (nextId: string) => {
      setServerProblem(null);
      setVariantId(nextId);
      // Options that only this size has start from their defaults; answers already given are kept.
      setSelections((current) => {
        const answered = new Set(current.map((selection) => selection.groupId));
        const fresh = defaultSelections(product, nextId).filter((selection) => !answered.has(selection.groupId));
        return fresh.length ? [...current, ...fresh] : current;
      });
    },
    [product],
  );

  const setSelection = useCallback((groupId: string, value: Omit<Selection, "groupId">) => {
    setServerProblem(null);
    setSelections((current) => [...current.filter((selection) => selection.groupId !== groupId), { groupId, ...value }]);
  }, []);

  const changeQuantity = useCallback((next: number) => {
    setServerProblem(null);
    setQuantity(next);
  }, []);

  const submit = () => {
    if (pending || edit.status === "loading" || !variantId) return;
    setServerProblem(null);
    if (!result || !result.ok) {
      setAttempted(true);
      showProblem(localError?.groupId);
      return;
    }
    const payload = { variantId, selections: cleaned, quantity, note: note.trim() };
    startSubmit(async () => {
      const response = edit.status === "ready" ? await updateItem({ itemId: edit.itemId, ...payload }) : await addItem({ productId: product.id, ...payload });
      if (!response.ok) {
        const groupId = typeof response.details?.groupId === "string" ? response.details.groupId : undefined;
        setServerProblem({ message: response.message, groupId });
        showProblem(groupId);
        return;
      }
      cart.setCount(response.data.itemCount);
      if (edit.status === "ready") {
        toast.success("Your cart has been updated");
        router.push("/cart");
      } else {
        cart.openCart();
      }
    });
  };

  const toggleWish = () => {
    if (wishPending) return;
    if (viewer && !viewer.signedIn) {
      router.push(loginHref);
      return;
    }
    startWish(async () => {
      const response = await toggleWishlistItem({ productId: product.id });
      if (!response.ok) {
        // The session ended, or the first check has not come back yet and the visitor is signed out.
        if (response.code === "unauthorised") router.push(loginHref);
        else toast.error(response.message);
        return;
      }
      setViewer((current) => ({ signedIn: true, stock: current?.stock ?? null, wished: response.data.saved }));
      toast.success(response.data.saved ? "Saved to your wishlist" : "Removed from your wishlist");
    });
  };

  const value: BuyContextValue = {
    product,
    variants,
    variant,
    groups,
    selections,
    quantity,
    note,
    maxQuantity,
    priced,
    status,
    liveStock,
    problem,
    edit,
    pending,
    wished: viewer?.wished ?? false,
    wishPending,
    chooseVariant,
    setSelection,
    setQuantity: changeQuantity,
    setNote,
    submit,
    toggleWish,
  };

  return <BuyContext.Provider value={value}>{children}</BuyContext.Provider>;
}
