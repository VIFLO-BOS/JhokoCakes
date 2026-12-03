import type { Metadata } from "next";
import { CollectionPage, collectionMetadata } from "@/components/shop/collection-page";

/** Served from cache; refreshed when staff change the collection's content or its products, and at least hourly. */
export const revalidate = 3600;

export function generateMetadata(): Promise<Metadata> {
  return collectionMetadata("drinks");
}

export default function DrinksCollectionPage() {
  return <CollectionPage slug="drinks" />;
}
