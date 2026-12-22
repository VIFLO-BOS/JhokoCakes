import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { MAX_ADDRESSES, listAddresses } from "@/modules/customers";
import { AccountHeader } from "@/components/account/account-header";
import { AddressBook } from "@/components/account/address-book";

export const metadata: Metadata = { title: "Addresses" };

/** Saved delivery addresses, default first. */
export default async function AccountAddressesPage() {
  const user = await requireUser("/account/addresses");
  const addresses = await listAddresses(user.id);

  return (
    <div className="min-w-0">
      <AccountHeader title="Addresses" lead="Where you like your orders delivered. Your default address is filled in for you at checkout." />
      <AddressBook addresses={addresses} max={MAX_ADDRESSES} />
    </div>
  );
}
