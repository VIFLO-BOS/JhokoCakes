"use client";

import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { DefaultValues } from "react-hook-form";
import { pluralise } from "@/lib/utils";
import { deleteDeliveryZoneAction, reorderDeliveryZonesAction, saveDeliveryZoneAction } from "@/modules/scheduling/actions";
import { ControlledField, FormGrid, SwitchField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { MoneyField } from "@/components/forms/money-input";
import { TagInput } from "@/components/forms/tag-input";
import { EmptyState } from "@/components/data/empty-state";
import { Money } from "@/components/data/money";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ConfirmAction, MoveButtons, SampleBadge, moved, useAction } from "@/components/admin/catalog/shared";
import { EditorDialog, useEditorSave } from "@/components/admin/settings/editor-dialog";
import { zoneFormSchema, type ZoneFormValues } from "@/components/admin/settings/schemas";

export type ZoneView = {
  id: string;
  name: string;
  areas: string[];
  fee: number;
  minOrder: number;
  freeDeliveryAbove: number | null;
  sameDayAllowed: boolean;
  extraLeadTimeHours: number;
  isActive: boolean;
  isSample: boolean;
};

function toFormValues(zone: ZoneView | null): DefaultValues<ZoneFormValues> {
  // A new zone starts with no fee, so the fee has to be typed in rather than silently being free.
  if (!zone) return { name: "", areas: [], fee: undefined, minOrder: 0, freeDeliveryAbove: null, sameDayAllowed: true, extraLeadTimeHours: 0, isActive: true };
  return { name: zone.name, areas: [...zone.areas], fee: zone.fee, minOrder: zone.minOrder, freeDeliveryAbove: zone.freeDeliveryAbove, sameDayAllowed: zone.sameDayAllowed, extraLeadTimeHours: zone.extraLeadTimeHours, isActive: zone.isActive };
}

function ZoneDialog({ zone, open, onOpenChange }: { zone: ZoneView | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const form = useZodForm(zoneFormSchema, { defaultValues: toFormValues(zone) });
  const close = () => onOpenChange(false);
  const { submit, pending } = useEditorSave(form, (data) => saveDeliveryZoneAction({ id: zone?.id ?? null, data }), {
    success: zone ? `${zone.name} saved` : "Delivery zone added",
    onDone: close,
  });

  return (
    <EditorDialog
      open={open}
      onOpenChange={onOpenChange}
      title={zone ? `Edit ${zone.name}` : "Add a delivery zone"}
      description="Customers choose a zone at checkout. Its fee is added to their order, and the rules below decide whether they can order."
      form={form}
      onSubmit={submit}
      pending={pending}
      saveLabel={zone ? "Save zone" : "Add zone"}
    >
      <TextField form={form} name="name" label="Zone name" required hint="What customers pick at checkout, for example Lekki and Ajah." />
      <ControlledField form={form} name="areas" label="Areas covered" optional hint="Neighbourhoods or landmarks, shown under the zone name to help customers choose. Press Enter or comma after each.">
        {({ field, id, aria }) => (
          <TagInput id={id} value={field.value ?? []} onChange={field.onChange} onBlur={field.onBlur} max={60} placeholder="Add an area" ariaInvalid={aria["aria-invalid"]} ariaDescribedBy={aria["aria-describedby"]} />
        )}
      </ControlledField>
      <FormGrid>
        <MoneyField form={form} name="fee" label="Delivery fee" required placeholder="0" hint="Enter 0 for free delivery." />
        <MoneyField form={form} name="minOrder" label="Smallest order accepted" placeholder="0" hint="Orders below this cannot choose the zone. 0 for no minimum." />
        <MoneyField form={form} name="freeDeliveryAbove" label="Free delivery from" optional placeholder="Never free" hint="Orders at or above this amount pay no delivery fee. Leave empty to always charge." />
        <TextField form={form} name="extraLeadTimeHours" label="Extra notice (hours)" type="number" inputMode="numeric" min={0} max={240} step={1} hint="Added to each product's preparation time for this zone. 0 for none." />
      </FormGrid>
      <SwitchField form={form} name="sameDayAllowed" label="Same-day delivery allowed" hint="When off, orders to this zone are delivered tomorrow at the earliest." />
      <SwitchField form={form} name="isActive" label="Offer this zone at checkout" hint="Switch off to stop new orders to this zone without deleting it." />
    </EditorDialog>
  );
}

function ZoneFacts({ zone }: { zone: ZoneView }) {
  const facts = [
    { label: "Fee", value: zone.fee === 0 ? "Free" : <Money amount={zone.fee} /> },
    { label: "Minimum order", value: zone.minOrder === 0 ? "None" : <Money amount={zone.minOrder} /> },
    { label: "Free from", value: zone.freeDeliveryAbove === null ? "Never" : <Money amount={zone.freeDeliveryAbove} /> },
    { label: "Extra notice", value: zone.extraLeadTimeHours === 0 ? "None" : pluralise(zone.extraLeadTimeHours, "hour") },
  ];
  return (
    <dl className="mt-3 grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 text-sm 2xs:grid-cols-2 lg:grid-cols-4">
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0">
          <dt className="text-muted">{fact.label}</dt>
          <dd className="font-medium break-anywhere text-espresso">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ZoneCard({ zone, index, count, onMove, moving }: { zone: ZoneView; index: number; count: number; onMove: (by: -1 | 1) => void; moving: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="min-w-0 rounded-panel border border-line bg-white p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <p className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-sm text-muted tabular-nums">{index + 1}.</span>
            <span className="font-semibold break-anywhere text-espresso">{zone.name}</span>
            {zone.isSample ? <SampleBadge /> : null}
            {zone.isActive ? null : <Badge tone="neutral" size="sm">Not offered</Badge>}
            {zone.sameDayAllowed ? null : <Badge tone="info" size="sm">No same-day</Badge>}
          </p>
          {zone.areas.length > 0 ? (
            <p className="mt-1 flex min-w-0 gap-1.5 text-sm text-cocoa">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
              <span className="min-w-0 break-anywhere">{zone.areas.join(", ")}</span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">No areas listed</p>
          )}
        </div>
        <MoveButtons index={index} count={count} onMove={onMove} label={zone.name} disabled={moving} />
      </div>
      <ZoneFacts zone={zone} />
      <div className="mt-4 flex min-w-0 flex-col gap-2 border-t border-line pt-4 2xs:flex-row 2xs:flex-wrap">
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
          Edit<span className="sr-only"> {zone.name}</span>
        </Button>
        <ConfirmAction
          trigger={
            <Button variant="ghost" size="sm" className="text-danger">
              <Trash2 aria-hidden="true" />
              Delete<span className="sr-only"> {zone.name}</span>
            </Button>
          }
          title={`Delete ${zone.name}?`}
          description="Customers will no longer be able to choose this zone. Orders already placed keep their delivery details and fee. To pause deliveries instead, edit the zone and switch it off."
          confirmLabel="Delete zone"
          action={() => deleteDeliveryZoneAction({ id: zone.id })}
          success={`${zone.name} deleted`}
        />
      </div>
      {editing ? <ZoneDialog zone={zone} open onOpenChange={setEditing} /> : null}
    </li>
  );
}

/** Delivery zones: list in checkout order, add, edit, reorder and delete. */
export function DeliveryZones({ zones }: { zones: ZoneView[] }) {
  const [adding, setAdding] = useState(false);
  const [order, setOrder] = useState(zones);
  const [synced, setSynced] = useState(zones);
  const { pending, run } = useAction();

  // New server data (after a save or someone else's change) replaces the local order.
  if (zones !== synced) {
    setSynced(zones);
    setOrder(zones);
  }

  const move = (index: number, by: -1 | 1) => {
    const next = moved(order, index, by);
    const previous = order;
    setOrder(next);
    void run(() => reorderDeliveryZonesAction({ orderedIds: next.map((zone) => zone.id) }), { success: "Zone order saved" }).then((ok) => {
      if (!ok) setOrder(previous);
    });
  };

  const activeCount = order.filter((zone) => zone.isActive).length;

  return (
    <Panel>
      <PanelHeader
        title="Delivery zones"
        description="The areas you deliver to, in the order customers see them at checkout. Each order pays the fee of the zone it is delivered to."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Add a zone
          </Button>
        }
      />
      <div className="grid min-w-0 gap-4">
        {order.length === 0 ? (
          <EmptyState icon={<MapPin />} title="No delivery zones yet" description="Customers cannot choose delivery at checkout until you add at least one zone. Pickup still works." />
        ) : (
          <>
            {activeCount === 0 ? (
              <Alert tone="warning" title="No zone is offered">
                Every zone is switched off, so customers cannot choose delivery at checkout. Edit a zone and switch it on to take delivery orders.
              </Alert>
            ) : null}
            {order.some((zone) => zone.isSample) ? (
              <Alert tone="neutral">Zones marked Sample came with the starter set-up. Edit their names, areas and fees to match where you really deliver.</Alert>
            ) : null}
            <ol className="grid min-w-0 gap-3" aria-label="Delivery zones in checkout order">
              {order.map((zone, index) => (
                <ZoneCard key={zone.id} zone={zone} index={index} count={order.length} onMove={(by) => move(index, by)} moving={pending} />
              ))}
            </ol>
          </>
        )}
      </div>
      {adding ? <ZoneDialog zone={null} open onOpenChange={setAdding} /> : null}
    </Panel>
  );
}
