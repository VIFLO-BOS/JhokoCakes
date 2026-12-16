import { z } from "zod";

/**
 * Input schemas for the staff customer screens, shared by the browser forms and the Server Actions
 * in `modules/customers/staff-actions.ts`.
 */

const accountId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "That customer could not be found.");

export const addCustomerNoteSchema = z.object({
  userId: accountId,
  text: z.string().trim().min(2, "Write the note first.").max(2000, "Keep the note under 2,000 characters."),
});
export type AddCustomerNoteInput = z.input<typeof addCustomerNoteSchema>;

export const deleteCustomerNoteSchema = z.object({
  userId: accountId,
  noteId: z.string().min(1).max(40),
});
