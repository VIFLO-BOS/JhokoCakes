import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireStaff, requireStaffForEnrolment } from "@/server/auth/session";
import { getAdminNavBadges } from "@/modules/analytics/badges";
import { AdminShell } from "@/components/layout/admin-shell";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Dashboard · Jhoko Cakes" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Staff dashboard. This layout refuses anyone who is not staff; each page then checks the
 * specific permission it needs, and every action checks again (ARCHITECTURE §12.5).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The two-step verification page must stay reachable for staff who have not enrolled yet.
  const pathname = (await headers()).get("x-pathname") ?? "";
  const user = pathname.startsWith("/admin/security") ? await requireStaffForEnrolment() : await requireStaff();

  const badges = await getAdminNavBadges(user);

  return (
    <AdminShell user={{ name: user.name, email: user.email, role: user.role }} badges={badges}>
      {children}
    </AdminShell>
  );
}
