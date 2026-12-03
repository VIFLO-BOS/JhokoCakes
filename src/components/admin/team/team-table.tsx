import Link from "next/link";
import { ShieldCheck, ShieldOff, UsersRound } from "lucide-react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { ROLE_LABELS } from "@/server/auth/permissions";
import type { TeamMember } from "@/modules/team/types";
import { EmptyState } from "@/components/data/empty-state";
import { ResponsiveTable, type TableColumn } from "@/components/data/responsive-table";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { MemberActions } from "@/components/admin/team/member-actions";

const ROLE_TONES: Record<TeamMember["role"], BadgeTone> = { admin: "dark", manager: "champagne", staff: "neutral" };

/** Everyone with dashboard access: a table from 768px, cards below. */
export function TeamTable({ members, currentUserId, adminCount }: { members: TeamMember[]; currentUserId: string; adminCount: number }) {
  const columns: TableColumn<TeamMember>[] = [
    {
      key: "member",
      header: "Team member",
      primary: true,
      cell: (member) => (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold break-anywhere text-espresso">{member.name}</span>
            {member.id === currentUserId ? (
              <Badge tone="blush" size="sm">
                You
              </Badge>
            ) : null}
            {member.banned ? (
              <Badge tone="danger" size="sm">
                Blocked
              </Badge>
            ) : null}
          </span>
          <span className="text-sm font-normal break-anywhere text-cocoa">{member.email}</span>
          {!member.emailVerified ? <span className="text-xs font-normal text-muted">Email address not confirmed yet</span> : null}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (member) => (
        <Badge tone={ROLE_TONES[member.role]} size="sm" className="whitespace-normal">
          {ROLE_LABELS[member.role]}
        </Badge>
      ),
    },
    {
      key: "twoFactor",
      header: "Two-step",
      cell: (member) =>
        member.twoFactorEnabled ? (
          <Badge tone="success" size="sm">
            <ShieldCheck aria-hidden="true" />
            On
          </Badge>
        ) : (
          <Badge tone="warning" size="sm">
            <ShieldOff aria-hidden="true" />
            Off
          </Badge>
        ),
    },
    {
      key: "active",
      header: "Last active",
      cell: (member) =>
        member.lastActiveAt ? (
          <span className="flex min-w-0 flex-col">
            <time dateTime={member.lastActiveAt.toISOString()} title={formatInstant(member.lastActiveAt)} className="md:whitespace-nowrap">
              {formatRelative(member.lastActiveAt)}
            </time>
            <span className="text-xs text-muted">
              {member.activeSessions} {member.activeSessions === 1 ? "session" : "sessions"} open
            </span>
          </span>
        ) : (
          <span className="text-muted">No open sessions</span>
        ),
    },
    {
      key: "actions",
      header: "Manage",
      align: "right",
      cell: (member) =>
        member.id === currentUserId ? (
          <Link href="/admin/security" className="inline-flex min-h-11 items-center text-sm font-medium text-espresso underline underline-offset-4">
            Your security settings
          </Link>
        ) : (
          <MemberActions member={member} currentUserId={currentUserId} adminCount={adminCount} />
        ),
    },
  ];

  return (
    <ResponsiveTable
      rows={members}
      columns={columns}
      rowKey={(member) => member.id}
      caption="Team members"
      empty={<EmptyState icon={<UsersRound />} title="No team members yet" description="Invite the people who run the shop with you. They will get an email to choose their password." />}
    />
  );
}
