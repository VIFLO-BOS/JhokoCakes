import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PillLink } from "@/components/noir/pill-button";
import { FallbackScreen } from "@/components/shop/fallback-screen";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

/** Any address that matches no page. A plain search form, so it works before JavaScript loads. */
export default function NotFound() {
  return (
    <FallbackScreen eyebrow="Page not found" title="This page is not on the menu" description="The link may be old or mistyped. Search the menu, or start from one of the pages below.">
      <form action="/shop" method="get" role="search" className="flex w-full max-w-md flex-col gap-2 xs:flex-row">
        <label htmlFor="not-found-search" className="sr-only">
          Search the menu
        </label>
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-fg-60" />
          <Input id="not-found-search" name="q" type="search" enterKeyHint="search" maxLength={80} placeholder="Search cakes, small chops, drinks" className="pl-11" />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <div className="flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
        <PillLink href="/" full="below-xs">
          Back to home
        </PillLink>
        <PillLink href="/shop" variant="outline" full="below-xs">
          Browse the shop
        </PillLink>
      </div>
    </FallbackScreen>
  );
}
