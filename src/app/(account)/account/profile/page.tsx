import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, MailWarning } from "lucide-react";
import { formatPhone } from "@/lib/phone";
import { getCurrentUserFresh, requireUser } from "@/server/auth/session";
import { isStaffRole } from "@/server/auth/permissions";
import { countOpenOrders } from "@/modules/account/queries";
import { getProfile } from "@/modules/customers";
import { DeleteAccount } from "@/components/account/delete-account";
import { PasswordForm, ProfileForm } from "@/components/account/profile-forms";
import { ResendVerificationButton } from "@/components/account/resend-verification";
import { OrderPanel } from "@/components/checkout/order-details";
import { PageHeader } from "@/components/data/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Profile" };

/**
 * The account's own details: name, phone and email preference; the email address and whether it
 * is confirmed; the password; and deleting the account (ARCHITECTURE §8.7). Identity is read fresh
 * from the database, not the session cookie's short cache.
 */
export default async function AccountProfilePage() {
  const sessionUser = await requireUser("/account/profile");
  const user = (await getCurrentUserFresh()) ?? sessionUser;
  const staff = isStaffRole(user.role);
  const [profile, openOrders] = await Promise.all([getProfile(user.id), staff ? Promise.resolve(0) : countOpenOrders(user.id)]);

  return (
    <div className="min-w-0">
      <PageHeader title="Profile" description="Your details, sign-in and email preferences." />

      <div className="grid min-w-0 gap-6">
        <OrderPanel title="Your details" id="details">
          <ProfileForm defaults={{ name: user.name, phone: profile.phone ? formatPhone(profile.phone) : "", marketingOptIn: profile.marketingOptIn }} />
        </OrderPanel>

        <OrderPanel title="Email address" id="email">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <p className="min-w-0 font-medium break-anywhere text-espresso">{user.email}</p>
            {user.emailVerified ? (
              <Badge tone="success" size="sm">
                <BadgeCheck aria-hidden />
                Confirmed
              </Badge>
            ) : (
              <Badge tone="warning" size="sm">
                <MailWarning aria-hidden />
                Not confirmed yet
              </Badge>
            )}
          </div>
          {user.emailVerified ? (
            <p className="mt-2 text-sm text-cocoa">We send order confirmations, delivery updates and password resets here.</p>
          ) : (
            <div className="mt-2 grid gap-3">
              <p className="text-sm text-cocoa">Open the link we emailed you to confirm this address. Confirming keeps your account secure and adds any orders you placed as a guest with this email.</p>
              <ResendVerificationButton email={user.email} />
            </div>
          )}
          <p className="mt-3 text-sm text-muted">
            To use a different email address,{" "}
            <Link href="/contact" className="font-medium text-espresso underline underline-offset-4">
              contact us
            </Link>{" "}
            and we will change it for you.
          </p>
        </OrderPanel>

        <OrderPanel title="Password" id="password">
          <PasswordForm />
          {staff ? (
            <p className="mt-4 text-sm text-muted">
              Two-step verification for your staff account is managed on the{" "}
              <Link href="/admin/security" className="font-medium text-espresso underline underline-offset-4">
                dashboard security page
              </Link>
              .
            </p>
          ) : null}
        </OrderPanel>

        <OrderPanel title="Delete your account" id="delete">
          {staff ? (
            <p className="text-sm text-cocoa">Staff accounts are managed by an administrator. Ask the owner to remove your account.</p>
          ) : (
            <div className="grid min-w-0 gap-4">
              <div className="grid gap-2 text-sm text-cocoa">
                <p>If you delete your account:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Your profile, saved addresses, wishlist, cart and notifications are removed, and you are signed out everywhere.</li>
                  <li>Orders and payments are kept as financial records, as the law requires, but are no longer linked to you. Order emails you already have keep working.</li>
                  <li>Reviews you wrote stay on the site, shown as “Former customer”.</li>
                  <li>Custom cake requests stay with our team. Contact us if you would like them removed too.</li>
                </ul>
                <p>This cannot be undone.</p>
              </div>
              {openOrders > 0 ? (
                <Alert tone="warning" title={openOrders === 1 ? "You have an order that is unpaid or in progress" : `You have ${openOrders} orders that are unpaid or in progress`}>
                  You can delete your account once {openOrders === 1 ? "it is" : "they are"} completed or cancelled.{" "}
                  <Link href="/account/orders" className="font-medium underline underline-offset-4">
                    See your orders
                  </Link>
                </Alert>
              ) : (
                <div>
                  <DeleteAccount email={user.email} />
                </div>
              )}
            </div>
          )}
        </OrderPanel>
      </div>
    </div>
  );
}
