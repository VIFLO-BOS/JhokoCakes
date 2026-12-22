"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useOptimistic, useRef, useTransition, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EMPTY_SHOP_PARAMS, shopHref, type ShopParams } from "@/components/shop/params";

/**
 * Filtering without page reloads (ARCHITECTURE §15.3). Every control writes the address with
 * `router.replace` inside one shared transition: the server renders the new results while the
 * previous ones stay on screen, dimmed, and the controls show the new choice straight away.
 */

type ShopNav = {
  /** The listing's own address, without parameters: "/shop" or "/shop/cakes". */
  basePath: string;
  /** The parameters on screen: the address, or the change being loaded. */
  params: ShopParams;
  pending: boolean;
  /** Changes some parameters and returns to the first page. */
  update: (patch: Partial<ShopParams>) => void;
  /** Removes every filter, search and sort. */
  reset: () => void;
  /** Navigates within the listing (pagination), keeping the previous results visible meanwhile. */
  go: (href: string) => void;
};

const ShopNavContext = createContext<ShopNav | null>(null);

export function useShopNav(): ShopNav {
  const value = useContext(ShopNavContext);
  if (!value) throw new Error("useShopNav must be used inside <ShopNavProvider>.");
  return value;
}

export function ShopNavProvider({ basePath, current, children }: { basePath: string; current: ShopParams; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [params, setOptimistic] = useOptimistic(current);

  const navigate = useCallback(
    (next: ShopParams) => {
      startTransition(() => {
        setOptimistic(next);
        router.replace(shopHref(basePath, next), { scroll: false });
      });
    },
    [basePath, router, setOptimistic],
  );

  const value = useMemo<ShopNav>(
    () => ({
      basePath,
      params,
      pending,
      update: (patch) => navigate({ ...params, ...patch, page: 1 }),
      reset: () => navigate(EMPTY_SHOP_PARAMS),
      go: (href) => startTransition(() => router.push(href, { scroll: false })),
    }),
    [basePath, params, pending, navigate, router],
  );

  return <ShopNavContext.Provider value={value}>{children}</ShopNavContext.Provider>;
}

/**
 * Wraps the results. Dims them while new ones load, and turns clicks on the pagination links
 * (real links, so they work before JavaScript and for search engines) into in-place navigation
 * that scrolls back to the top of the results. The scroll margin clears the category strip, which
 * sits under the navigation (the page already keeps the navigation's own height clear).
 */
export function ShopResults({ children, className }: { children: ReactNode; className?: string }) {
  const { pending, go } = useShopNav();
  const ref = useRef<HTMLDivElement>(null);
  const scrollWhenLoaded = useRef(false);

  useEffect(() => {
    if (pending || !scrollWhenLoaded.current) return;
    scrollWhenLoaded.current = false;
    const element = ref.current;
    if (element && element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: "start" });
  }, [pending]);

  // Capture phase: runs before the link's own handler, which then sees the click was handled.
  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('nav[aria-label="Pagination"] a[href]');
    const href = link?.getAttribute("href");
    if (!href) return;
    event.preventDefault();
    scrollWhenLoaded.current = true;
    go(href);
  };

  return (
    <div ref={ref} onClickCapture={onClickCapture} aria-busy={pending || undefined} className={cn("min-w-0 scroll-mt-20 transition-opacity duration-200", pending && "opacity-55", className)}>
      {children}
    </div>
  );
}
