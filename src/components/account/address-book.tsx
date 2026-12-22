"use client";

import { Check, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionFail } from "@/lib/result";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { deleteMyAddress, makeDefaultAddress, saveMyAddress } from "@/modules/customers/actions";
import { addressInputSchema, type Address } from "@/modules/customers/types";
import { CheckboxField, FormGrid, TextField, TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";
import { ConfirmDialog } from "@/components/data/confirm-dialog";
import { EmptyState } from "@/components/data/empty-state";
import { ACCOUNT_NOTE, ACCOUNT_PANEL } from "@/components/account/account-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

/**
 * The customer's saved delivery addresses: add, edit, delete and choose the default. Every change
 * goes through a Server Action that acts on the signed-in account only, then the page reloads its data.
 */

type Editing = { mode: "new" } | { mode: "edit"; address: Address } | null;

/** Errors from the action name fields as `address.line1` (schema) or `line1` (module); the form uses `line1`. */
function forAddressForm(result: ActionFail): ActionFail {
  if (!result.fieldErrors) return result;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(result.fieldErrors)) fieldErrors[key.replace(/^address\./, "")] = messages;
  return { ...result, fieldErrors };
}

function blank(isFirst: boolean) {
  return { label: "Home", recipientName: "", recipientPhone: "", line1: "", line2: "", city: "", state: "", landmark: "", instructions: "", zoneId: null, isDefault: isFirst };
}

function AddressForm({ editing, isFirst, onDone }: { editing: Exclude<Editing, null>; isFirst: boolean; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const existing = editing.mode === "edit" ? editing.address : null;
  const form = useZodForm(addressInputSchema, {
    defaultValues: existing ? { ...existing, recipientPhone: formatPhone(existing.recipientPhone) } : blank(isFirst),
  });

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const result = await saveMyAddress({ addressId: existing?.id ?? null, address: values });
      if (!result.ok) {
        applyActionErrors(form, forAddressForm(result));
        toast.error(result.message);
        return;
      }
      toast.success(existing ? "Address updated" : "Address saved");
      onDone();
      router.refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 grid min-w-0 gap-4">
      <FormGrid>
        <TextField form={form} name="label" label="Name this address" hint="For example Home, Office or Mum’s place." maxLength={40} className="sm:col-span-2" />
        <TextField form={form} name="recipientName" label="Recipient’s name" required autoComplete="name" maxLength={80} />
        <TextField form={form} name="recipientPhone" label="Recipient’s phone" required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0803 123 4567" />
        <TextField form={form} name="line1" label="Street address" required autoComplete="address-line1" maxLength={160} className="sm:col-span-2" />
        <TextField form={form} name="line2" label="Flat, floor or building" optional autoComplete="address-line2" maxLength={160} className="sm:col-span-2" />
        <TextField form={form} name="city" label="City or town" required autoComplete="address-level2" maxLength={80} />
        <TextField form={form} name="state" label="State" optional autoComplete="address-level1" maxLength={80} />
        <TextField form={form} name="landmark" label="Nearest landmark" optional maxLength={160} className="sm:col-span-2" />
        <TextareaField form={form} name="instructions" label="Delivery instructions" optional rows={3} maxLength={400} placeholder="Gate code, which door, who to ask for" className="sm:col-span-2" />
      </FormGrid>
      {existing?.isDefault ? (
        <p className={ACCOUNT_NOTE}>This is your default address.</p>
      ) : isFirst ? (
        <p className={ACCOUNT_NOTE}>Your first address becomes your default.</p>
      ) : (
        <CheckboxField form={form} name="isDefault" label="Make this my default address" hint="Checkout fills it in for you." />
      )}
      <FormRootError form={form} />
      <div className="flex flex-col-reverse gap-2 xs:flex-row xs:justify-end">
        <Button variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <SubmitButton pending={pending}>{existing ? "Save changes" : "Save address"}</SubmitButton>
      </div>
    </form>
  );
}

function AddressCard({ address, onEdit }: { address: Address; onEdit: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const lines = [address.line1, address.line2, [address.city, address.state].filter(Boolean).join(", ")].filter(Boolean);

  const makeDefault = () =>
    start(async () => {
      const result = await makeDefaultAddress({ addressId: address.id });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(`${address.label || "This address"} is now your default`);
      router.refresh();
    });

  const remove = async () => {
    const result = await deleteMyAddress({ addressId: address.id });
    if (!result.ok) {
      toast.error(result.message);
      return false;
    }
    toast.success("Address deleted");
    router.refresh();
    return true;
  };

  return (
    <li className={cn(ACCOUNT_PANEL, "flex flex-col sm:p-6")}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="text-item-title min-w-0 break-anywhere text-fg">{address.label || "Address"}</h2>
        {address.isDefault ? (
          <Badge tone="champagne" size="sm">
            <Check aria-hidden="true" />
            Default
          </Badge>
        ) : null}
      </div>
      <address className="mt-3 flex-1 leading-relaxed not-italic text-fg-80">
        <span className="block font-medium break-anywhere text-fg">{address.recipientName}</span>
        <span className="block whitespace-nowrap">{formatPhone(address.recipientPhone)}</span>
        {lines.map((line) => (
          <span key={line} className="block break-anywhere">
            {line}
          </span>
        ))}
        {address.landmark ? <span className="block break-anywhere">Near {address.landmark}</span> : null}
        {address.instructions ? <span className="mt-2 block break-anywhere text-fg-60">“{address.instructions}”</span> : null}
      </address>
      <div className="mt-5 flex flex-col gap-2 border-t border-hair-10 pt-4 2xs:flex-row 2xs:flex-wrap">
        <Button variant="secondary" size="sm" className="min-h-11" onClick={onEdit} aria-label={`Edit ${address.label || "address"}`}>
          <Pencil aria-hidden />
          Edit
        </Button>
        {!address.isDefault ? (
          <Button variant="soft" size="sm" className="min-h-11" onClick={makeDefault} loading={pending}>
            <Star aria-hidden />
            Make default
          </Button>
        ) : null}
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm" className="min-h-11 text-danger" aria-label={`Delete ${address.label || "address"}`}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          }
          title="Delete this address?"
          description={`${address.label || "This address"} (${address.line1}, ${address.city}) will be removed from your account. Orders already placed keep their delivery details.`}
          confirmLabel="Delete address"
          tone="danger"
          onConfirm={remove}
        />
      </div>
    </li>
  );
}

export function AddressBook({ addresses, max }: { addresses: Address[]; max: number }) {
  const [editing, setEditing] = useState<Editing>(null);
  const full = addresses.length >= max;

  const addButton = (
    <Button onClick={() => setEditing({ mode: "new" })} disabled={full}>
      <Plus aria-hidden />
      Add an address
    </Button>
  );

  return (
    <div className="min-w-0">
      <div className="mb-5 flex min-w-0 flex-col gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-center 2xs:justify-between">
        <p className={ACCOUNT_NOTE} aria-live="polite">
          {addresses.length} of {max} addresses saved
          {full ? ". Delete one to add another." : ""}
        </p>
        {addresses.length ? addButton : null}
      </div>

      {addresses.length ? (
        <ul className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {addresses.map((address) => (
            <AddressCard key={address.id} address={address} onEdit={() => setEditing({ mode: "edit", address })} />
          ))}
        </ul>
      ) : (
        <EmptyState icon={<MapPin />} title="No saved addresses yet" description="Save where you like your cakes delivered and checkout fills it in for you." action={addButton} />
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => (open ? null : setEditing(null))}>
        <DialogContent className="xs:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.mode === "edit" ? "Edit address" : "Add an address"}</DialogTitle>
            <DialogDescription>We use this for delivery. The recipient’s phone helps our rider find them.</DialogDescription>
          </DialogHeader>
          {editing ? <AddressForm key={editing.mode === "edit" ? editing.address.id : "new"} editing={editing} isFirst={addresses.length === 0} onDone={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
