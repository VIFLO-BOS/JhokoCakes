"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { formatInstant } from "@/lib/dates";
import { addCustomerNoteAction, deleteCustomerNoteAction } from "@/modules/customers/staff-actions";
import { addCustomerNoteSchema } from "@/components/admin/customers/schemas";
import { ConfirmDialog } from "@/components/data/confirm-dialog";
import { TextareaField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { useAction } from "@/components/admin/catalog/shared";

export type AdminNoteItem = { id: string; text: string; authorName: string; createdAt: string };

/** Staff-only notes on a customer: newest first, with a form to add one and a delete on each. */
export function AdminNotes({ userId, customerName, notes, canWrite }: { userId: string; customerName: string; notes: AdminNoteItem[]; canWrite: boolean }) {
  return (
    <div className="grid min-w-0 gap-5">
      {canWrite ? <AddNoteForm userId={userId} /> : null}
      {notes.length === 0 ? (
        <p className="text-sm text-muted">No notes yet.</p>
      ) : (
        <ul className="grid min-w-0 gap-3">
          {notes.map((note) => (
            <li key={note.id} className="min-w-0 rounded-control border border-line p-3.5">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm whitespace-pre-line break-anywhere text-espresso">{note.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    {note.authorName} · <time dateTime={note.createdAt}>{formatInstant(note.createdAt)}</time>
                  </p>
                </div>
                {canWrite ? <DeleteNoteButton userId={userId} noteId={note.id} customerName={customerName} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddNoteForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(addCustomerNoteSchema, { defaultValues: { userId, text: "" } });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await addCustomerNoteAction({ ...values, userId });
          if (!result.ok) {
            applyActionErrors(form, result);
            return;
          }
          toast.success("Note added");
          form.reset({ userId, text: "" });
          router.refresh();
        } catch {
          form.setError("root", { type: "server", message: "We could not reach the server. Check your connection and try again." });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid min-w-0 gap-3">
      <TextareaField form={form} name="text" label="Add a note" maxLength={2000} rows={3} hint="Seen only by staff. For example: prefers WhatsApp; allergic to nuts." />
      <FormRootError form={form} />
      <div>
        <Button type="submit" variant="secondary" loading={pending} fullWidth className="xs:w-auto">
          <Plus aria-hidden="true" />
          Add note
        </Button>
      </div>
    </form>
  );
}

function DeleteNoteButton({ userId, noteId, customerName }: { userId: string; noteId: string; customerName: string }) {
  const { run } = useAction();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label="Delete this note" className="-mt-2 -mr-2">
          <Trash2 aria-hidden="true" />
        </Button>
      }
      title="Delete this note?"
      description={`It is removed from ${customerName}'s record for every member of staff. The audit log keeps a copy.`}
      confirmLabel="Delete note"
      tone="danger"
      onConfirm={() => run(() => deleteCustomerNoteAction({ userId, noteId }), { success: "Note deleted" })}
    />
  );
}
