import type { Metadata } from "next";
import { env } from "@/server/env";
import { requireStaffForEnrolment } from "@/server/auth/session";
import { PageHeader } from "@/components/data/page-header";
import { TwoFactorSettings } from "@/components/admin/two-factor-settings";

export const metadata: Metadata = { title: "Security" };

/** Two-step verification for staff. Reachable before enrolment so new staff can set it up. */
export default async function AdminSecurityPage() {
  const user = await requireStaffForEnrolment();
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Security" description="Protect your dashboard account with a second step at sign-in." />
      <TwoFactorSettings enabled={user.twoFactorEnabled} required={env.requireStaff2fa} email={user.email} />
    </div>
  );
}
