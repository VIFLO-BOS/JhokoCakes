"use client";

import { Pencil, Plus, Store, Trash2 } from "lucide-react";
import { useState } from "react";
import { deletePickupLocationAction, savePickupLocationAction } from "@/modules/scheduling/actions";
import { SwitchField, TextareaField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { EmptyState } from "@/components/data/empty-state";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ConfirmAction, SampleBadge } from "@/components/admin/catalog/shared";
import { EditorDialog, useEditorSave } from "@/components/admin/settings/editor-dialog";
import { pickupFormSchema, type PickupFormValues } from "@/components/admin/settings/schemas";

export type PickupView = { id: string; name: string; address: string; instructions: string; isActive: boolean; isSample: boolean };

function toFormValues(location: PickupView | null): PickupFormValues {
  if (!location) return { name: "", address: "", instructions: "", isActive: true };
  return { name: location.name, address: location.address, instructions: location.instructions, isActive: location.isActive };
}

function PickupDialog({ location, onOpenChange }: { location: PickupView | null; onOpenChange: (open: boolean) => void }) {
  const form = useZodForm(pickupFormSchema, { defaultValues: toFormValues(location) });
  const { submit, pending } = useEditorSave(form, (data) => savePickupLocationAction({ id: location?.id ?? null, data }), {
    success: location ? `${location.name} saved` : "Pickup location added",
    onDone: () => onOpenChange(false),
  });

  return (
    <EditorDialog
      open
      onOpenChange={onOpenChange}
      title={location ? `Edit ${location.name}` : "Add a pickup location"}
      description="Where customers collect orders they choose to pick up. The name, address and instructions appear at checkout, and each order keeps the name and address it was placed with."
      form={form}
      onSubmit={submit}
      pending={pending}
      saveLabel={location ? "Save location" : "Add location"}
    >
      <TextField form={form} name="name" label="Name" required hint="For example Jhoko Cakes kitchen, Lekki." />
      <TextareaField form={form} name="address" label="Address" required rows={3} maxLength={240} />
      <TextareaField form={form} name="instructions" label="Collection instructions" optional rows={3} maxLength={400} hint="Parking, which door to use, what to bring." />
      <SwitchField form={form} name="isActive" label="Offer this location at checkout" hint="Switch off to stop new pickups here without deleting it." />
    </EditorDialog>
  );
}

function PickupCard({ location, lastActive }: { location: PickupView; lastActive: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="min-w-0 rounded-panel border border-line bg-white p-4 sm:p-5">
      <p className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="font-semibold break-anywhere text-espresso">{location.name}</span>
        {location.isSample ? <SampleBadge /> : null}
        {location.isActive ? null : (
          <Badge tone="neutral" size="sm">
            Not offered
          </Badge>
        )}
      </p>
      <p className="mt-1 text-sm break-anywhere whitespace-pre-line text-cocoa">{location.address}</p>
      {location.instructions ? <p className="mt-2 text-sm break-anywhere whitespace-pre-line text-muted">{location.instructions}</p> : null}
      <div className="mt-4 flex min-w-0 flex-col gap-2 border-t border-line pt-4 2xs:flex-row 2xs:flex-wrap">
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
          Edit<span className="sr-only"> {location.name}</span>
        </Button>
        <ConfirmAction
          trigger={
            <Button variant="ghost" size="sm" className="text-danger">
              <Trash2 aria-hidden="true" />
              Delete<span className="sr-only"> {location.name}</span>
            </Button>
          }
          title={`Delete ${location.name}?`}
          description={
            lastActive
              ? "This is the only location offered at checkout. Without one, customers cannot choose pickup. Orders already placed keep their pickup details."
              : "Customers will no longer be able to choose it. Orders already placed keep their pickup details."
          }
          confirmLabel="Delete location"
          action={() => deletePickupLocationAction({ id: location.id })}
          success={`${location.name} deleted`}
        />
      </div>
      {editing ? <PickupDialog location={location} onOpenChange={setEditing} /> : null}
    </li>
  );
}

/** Where customers can collect their orders. */
export function PickupLocations({ locations }: { locations: PickupView[] }) {
  const [adding, setAdding] = useState(false);
  const active = locations.filter((location) => location.isActive);

  return (
    <Panel>
      <PanelHeader
        title="Pickup locations"
        description="Places customers can collect their orders from. Pickup is free."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Add a location
          </Button>
        }
      />
      <div className="grid min-w-0 gap-4">
        {locations.length === 0 ? (
          <EmptyState icon={<Store />} title="No pickup locations yet" description="Customers cannot choose pickup at checkout until you add a location." />
        ) : (
          <>
            {active.length === 0 ? (
              <Alert tone="warning" title="Pickup is not offered">
                Every location is switched off, so customers cannot choose pickup at checkout.
              </Alert>
            ) : null}
            {locations.some((location) => location.isSample) ? <Alert tone="neutral">Locations marked Sample came with the starter set-up. Replace the sample address with your real one.</Alert> : null}
            <ul className="grid min-w-0 gap-3" aria-label="Pickup locations">
              {locations.map((location) => (
                <PickupCard key={location.id} location={location} lastActive={location.isActive && active.length === 1} />
              ))}
            </ul>
          </>
        )}
      </div>
      {adding ? <PickupDialog location={null} onOpenChange={setAdding} /> : null}
    </Panel>
  );
}
