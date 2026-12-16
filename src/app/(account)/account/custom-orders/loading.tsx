import { AccountListSkeleton } from "@/components/account/account-skeletons";

export default function AccountRequestsLoading() {
  return <AccountListSkeleton label="Loading your custom orders…" rows={3} />;
}
