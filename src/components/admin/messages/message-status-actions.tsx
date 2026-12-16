"use client";

import { Archive, ArchiveRestore, MailCheck, MailOpen } from "lucide-react";
import type { ContactMessage } from "@/modules/content/types";
import { setContactMessageStatusAction } from "@/modules/content/admin-actions";
import { useAction } from "@/components/admin/catalog/shared";
import { Button } from "@/components/ui/button";

type Status = ContactMessage["status"];

const MOVES: Record<Status, { to: Status; label: string; done: string; icon: typeof Archive }[]> = {
  new: [
    { to: "read", label: "Mark as read", done: "Marked as read", icon: MailCheck },
    { to: "archived", label: "Archive", done: "Archived", icon: Archive },
  ],
  read: [
    { to: "new", label: "Mark as new", done: "Marked as new", icon: MailOpen },
    { to: "archived", label: "Archive", done: "Archived", icon: Archive },
  ],
  archived: [{ to: "read", label: "Back to inbox", done: "Moved back to the inbox", icon: ArchiveRestore }],
};

/** Moves a contact message between new, read and archived. Checked and audited on the server. */
export function MessageStatusActions({ id, status, from }: { id: string; status: Status; from: string }) {
  const { pending, run } = useAction();
  return (
    <>
      {MOVES[status].map((move) => {
        const Icon = move.icon;
        return (
          <Button key={move.to} variant="ghost" disabled={pending} aria-label={`${move.label}: message from ${from}`} onClick={() => void run(() => setContactMessageStatusAction({ id, status: move.to }), { success: move.done })}>
            <Icon aria-hidden="true" />
            {move.label}
          </Button>
        );
      })}
    </>
  );
}
