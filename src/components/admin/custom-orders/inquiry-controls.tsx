"use client";

import { UserMinus, UserPlus } from "lucide-react";
import { useId, useState } from "react";
import type { InquiryStatus } from "@/modules/custom-orders/types";
import { changeInquiryStatus, setInquiryAssignee } from "@/modules/custom-orders/actions";
import { useAction } from "@/components/admin/catalog/shared";
import { statusLabel } from "@/components/data/status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

/** What a manual move means, shown under the choice. */
const MOVE_HINTS: Partial<Record<InquiryStatus, string>> = {
  in_review: "You are working on it. The customer is not told.",
  awaiting_customer: "You are waiting for the customer to answer a question. Sending a message does this for you.",
  declined: "The bakery will not take this request. Tell the customer why in a message.",
  closed: "Finished without an order, for example the customer went quiet.",
};

export interface InquiryControlsProps {
  inquiryId: string;
  status: InquiryStatus;
  /** The statuses this request may be moved to by hand. */
  transitions: readonly InquiryStatus[];
  assignedToId: string | null;
  assignedToName: string | null;
  viewerId: string;
}

/** Status change and assignment for a request (`inquiry:manage`). Each change is checked and audited on the server. */
export function InquiryControls({ inquiryId, status, transitions, assignedToId, assignedToName, viewerId }: InquiryControlsProps) {
  const selectId = useId();
  const [target, setTarget] = useState<InquiryStatus | "">("");
  const statusRun = useAction();
  const assignRun = useAction();
  const mine = assignedToId === viewerId;

  const move = () => {
    if (!target) return;
    void statusRun.run(() => changeInquiryStatus({ id: inquiryId, status: target }), { success: `Moved to "${statusLabel("inquiry", target)}"`, onOk: () => setTarget("") });
  };

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-2">
        {transitions.length > 0 ? (
          <>
            <Label htmlFor={selectId}>Move to</Label>
            <NativeSelect id={selectId} value={target} onChange={(event) => setTarget(event.target.value as InquiryStatus | "")} aria-describedby={`${selectId}-hint`}>
              <option value="">Choose a status</option>
              {transitions.map((option) => (
                <option key={option} value={option}>
                  {statusLabel("inquiry", option)}
                </option>
              ))}
            </NativeSelect>
            <p id={`${selectId}-hint`} className="text-sm text-muted">
              {target ? (MOVE_HINTS[target] ?? "") : `Now "${statusLabel("inquiry", status)}". Sending, accepting and declining a quotation move it for you.`}
            </p>
            <div className="flex min-w-0 flex-col 2xs:flex-row">
              <Button variant="secondary" disabled={!target} loading={statusRun.pending} onClick={move}>
                Change status
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">This request has become an order. Its status no longer changes here.</p>
        )}
      </div>

      <div className="grid min-w-0 gap-2 border-t border-line pt-4">
        <p className="text-sm font-medium text-espresso">Assigned to</p>
        <p className="text-sm break-anywhere text-cocoa">{assignedToId ? (mine ? "You" : (assignedToName ?? "A staff member")) : "Nobody yet"}</p>
        <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          {!mine ? (
            <Button variant="secondary" loading={assignRun.pending} onClick={() => void assignRun.run(() => setInquiryAssignee({ id: inquiryId, assignee: "me" }), { success: "Assigned to you" })}>
              <UserPlus aria-hidden="true" />
              {assignedToId ? "Take it over" : "Assign to me"}
            </Button>
          ) : null}
          {assignedToId ? (
            <Button variant="ghost" loading={assignRun.pending} onClick={() => void assignRun.run(() => setInquiryAssignee({ id: inquiryId, assignee: "nobody" }), { success: "Unassigned" })}>
              <UserMinus aria-hidden="true" />
              Unassign
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
