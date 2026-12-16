import { AccountCardsSkeleton } from "@/components/account/account-skeletons";

export default function AccountAddressesLoading() {
  return <AccountCardsSkeleton label="Loading your addresses…" cards={2} />;
}
