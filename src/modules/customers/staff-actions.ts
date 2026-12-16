"use server";

import { errors } from "@/lib/result";
import { truncate } from "@/lib/utils";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { addAdminNote, deleteAdminNote } from "@/modules/customers";
import { getCustomerForStaff } from "@/modules/customers/staff";
import { addCustomerNoteSchema, deleteCustomerNoteSchema } from "@/components/admin/customers/schemas";

/** Staff notes on a customer (ARCHITECTURE §12.4: managers and admins). Never shown to the customer; every change is audited. */

export const addCustomerNoteAction = action(
  { name: "customers.addNote", access: "customer:write", input: addCustomerNoteSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    // Only customer accounts get notes, and only ones that exist: this also stops a profile being created for a made-up id.
    const customer = await getCustomerForStaff(input.userId);
    if (!customer) throw errors.notFound("That customer");
    await addAdminNote(customer.id, input.text, { id: user.id, name: user.name });
    await audit({ actor: user, action: "customer.note_add", entityType: "customer", entityId: customer.id, summary: `Added a note on ${customer.email}: ${truncate(input.text, 120)}`, changes: { text: input.text }, ip });
  },
);

export const deleteCustomerNoteAction = action(
  { name: "customers.deleteNote", access: "customer:write", input: deleteCustomerNoteSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    const customer = await getCustomerForStaff(input.userId);
    if (!customer) throw errors.notFound("That customer");
    const note = customer.notes.find((item) => item.id === input.noteId);
    if (!note) throw errors.notFound("That note");
    await deleteAdminNote(customer.id, note.id);
    await audit({
      actor: user,
      action: "customer.note_delete",
      entityType: "customer",
      entityId: customer.id,
      summary: `Deleted a note on ${customer.email} written by ${note.authorName}.`,
      changes: { noteId: note.id, text: note.text, authorName: note.authorName },
      ip,
    });
  },
);
