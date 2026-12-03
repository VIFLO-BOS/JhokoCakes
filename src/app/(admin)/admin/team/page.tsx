import type { Metadata } from "next";
import { env } from "@/server/env";
import { requireStaff } from "@/server/auth/session";
import { ROLE_LABELS } from "@/server/auth/permissions";
import { getTeamSummary, listTeam } from "@/modules/team";
import { TEAM_ROLES, TEAM_ROLE_SUMMARY } from "@/modules/team/types";
import { DefinitionList } from "@/components/data/definition-list";
import { PageHeader } from "@/components/data/page-header";
import { Alert } from "@/components/ui/alert";
import { Panel, PanelHeader } from "@/components/ui/card";
import { InviteStaffDialog } from "@/components/admin/team/invite-dialog";
import { TeamTable } from "@/components/admin/team/team-table";

export const metadata: Metadata = { title: "Team" };

/** Staff accounts: who can use the dashboard, with which role (ARCHITECTURE §12.4). Admins only. */
export default async function TeamPage() {
  const user = await requireStaff("team:manage", "/admin/team");
  const [members, summary] = await Promise.all([listTeam(), getTeamSummary()]);
  const withoutTwoFactor = members.filter((member) => !member.twoFactorEnabled).length;

  return (
    <div className="min-w-0">
      <PageHeader title="Team" description="Everyone who can sign in to the dashboard, and what they can do there." actions={<InviteStaffDialog />} />

      <div className="grid min-w-0 gap-5">
        {env.requireStaff2fa ? (
          withoutTwoFactor > 0 ? (
            <Alert tone="info">
              Two-step verification is required for the dashboard. {withoutTwoFactor === 1 ? "One team member has" : `${withoutTwoFactor} team members have`} not set it up yet; they are asked to
              before they can open any other dashboard page.
            </Alert>
          ) : null
        ) : (
          <Alert tone="warning" title="Two-step verification is optional here">
            This environment does not require it (REQUIRE_STAFF_2FA is off), so team members can use the dashboard without it. In production it is required.
          </Alert>
        )}

        <p className="text-sm text-muted" aria-live="polite">
          {members.length} {members.length === 1 ? "person" : "people"} · {summary.adminCount} {summary.adminCount === 1 ? "admin" : "admins"}
        </p>
        <TeamTable members={members} currentUserId={user.id} adminCount={summary.adminCount} />

        <Panel>
          <PanelHeader title="What each role can do" description="You cannot change your own role or remove yourself, and the shop always keeps at least one admin." />
          <DefinitionList items={TEAM_ROLES.map((role) => ({ label: ROLE_LABELS[role], value: TEAM_ROLE_SUMMARY[role] }))} />
        </Panel>
      </div>
    </div>
  );
}
