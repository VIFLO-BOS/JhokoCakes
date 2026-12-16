import { AccountCardsSkeleton } from "@/components/account/account-skeletons";

export default function AccountWishlistLoading() {
  return <AccountCardsSkeleton label="Loading your wishlist…" cards={3} tall />;
}
