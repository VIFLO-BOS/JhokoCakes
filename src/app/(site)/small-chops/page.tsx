import type { Metadata } from "next";
import { CollectionPage, collectionMetadata } from "@/components/shop/collection-page";

/** Served from cache; refreshed when staff change the collection's content or its products, and at least hourly. */
export const revalidate = 3600;

export function generateMetadata(): Promise<Metadata> {
  return collectionMetadata("small-chops");
}

export default function SmallChopsCollectionPage() {
  return <CollectionPage slug="small-chops" />;
}
