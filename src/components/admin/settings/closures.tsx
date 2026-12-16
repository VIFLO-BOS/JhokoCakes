"use client";

import { CalendarOff, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { addDays, compareDateKeys, formatDateKey, type DateKey } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import { deleteClosureAction, saveClosureAction } from "@/modules/scheduling/actions";
import { deleteClosuresAction, saveClosureRangeAction } from "@/modules/scheduling/staff-actions";
import { FormGrid, SelectField, TextField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { EmptyState } from "@/components/data/empty-state";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ConfirmAction } from "@/components/admin/catalog/shared";
import { EditorDialog, useEditorSave } from "@/components/admin/settings/editor-dialog";
import { closureFormSchema, MAX_CLOSURE_RANGE_DAYS } from "@/components/admin/settings/schemas";

export type ClosureAppliesTo = "ALL" | "DELIVERY" | "PICKUP";
export type ClosureView = { id: string; date: DateKey; reason: string; appliesTo: ClosureAppliesTo };
export type BookedView = Record<DateKey, { total: number; delivery: number; pickup: number }>;

const APPLIES_LABEL: Record<ClosureAppliesTo, string> = { ALL: "Whole shop", DELIVERY: "Delivery only", PICKUP: "Pickup only" };
const APPLIES_OPTIONS = [
  { value: "ALL", label: "Delivery and pickup" },
  { value: "DELIVERY", label: "Delivery only" },
  { value: "PICKUP", label: "Pickup only" },
];

type ClosureGroup = { ids: string[]; from: DateKey; to: DateKey; reason: string; appliesTo: ClosureAppliesTo };

/** Runs of consecutive days with the same reason and scope, shown (and removed) together. */
function groupClosures(closures: ClosureView[]): ClosureGroup[] {
  const sorted = [...closures].sort((a, b) => compareDateKeys(a.date, b.date));
  const groups: ClosureGroup[] = [];
  for (const closure of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.reason === closure.reason && last.appliesTo === closure.appliesTo && addDays(last.to, 1) === closure.date) {
      last.ids.push(closure.id);
      last.to = closure.date;
    } else {
      groups.push({ ids: [closure.id], from: closure.date, to: closure.date, reason: closure.reason, appliesTo: closure.appliesTo });
    }
  }
  return groups;
}

function groupLabel(group: ClosureGroup): string {
  if (group.from === group.to) return formatDateKey(group.from, "long");
  return `${formatDateKey(group.from, "short")} to ${formatDateKey(group.to, "medium")}`;
}

/** Orders still to fulfil on the group's dates that the closure affects. */
function affectedOrders(group: ClosureGroup, booked: BookedView): number {
  let count = 0;
  for (let date = group.from; compareDateKeys(date, group.to) <= 0; date = addDays(date, 1)) {
    const entry = booked[date];
    if (!entry) continue;
    count += group.appliesTo === "ALL" ? entry.total : group.appliesTo === "DELIVERY" ? entry.delivery : entry.pickup;
  }
  return count;
}

function ClosureDialog({ today, onOpenChange }: { today: DateKey; onOpenChange: (open: boolean) => void }) {
  const form = useZodForm(closureFormSchema, { defaultValues: { from: "", to: "", reason: "", appliesTo: "ALL" } });
  const from = form.watch("from");
  const { submit, pending } = useEditorSave(
    form,
    async (values) => {
      if (!values.to || values.to === values.from) {
        const result = await saveClosureAction({ date: values.from, reason: values.reason, appliesTo: values.appliesTo });
        // The single-day action names its date field "date"; on this form it is "from".
        if (!result.ok && result.fieldErrors?.date) return { ...result, fieldErrors: { ...result.fieldErrors, from: result.fieldErrors.date } };
        return result.ok ? { ok: true as const, data: { count: 1 } } : result;
      }
      return saveClosureRangeAction({ from: values.from, to: values.to, reason: values.reason, appliesTo: values.appliesTo });
    },
    { success: (saved) => (saved.count === 1 ? "Closure added" : `${saved.count} days closed`), onDone: () => onOpenChange(false) },
  );

  return (
    <EditorDialog
      open
      onOpenChange={onOpenChange}
      title="Add a closure"
      description="Customers cannot choose a closed day at checkout. Orders already booked for it are not cancelled. A day that is already closed is updated with these details."
      form={form}
      onSubmit={submit}
      pending={pending}
      saveLabel="Add closure"
    >
      <FormGrid>
        <TextField form={form} name="from" label="Closed on" required type="date" min={today} hint="Lagos date." />
        <TextField form={form} name="to" label="Until (last day)" optional type="date" min={from || today} hint={`For more than one day. Up to ${MAX_CLOSURE_RANGE_DAYS} days.`} />
      </FormGrid>
      <SelectField form={form} name="appliesTo" label="What is closed" options={APPLIES_OPTIONS} />
      <TextField form={form} name="reason" label="Reason" optional maxLength={120} placeholder="Public holiday" hint="Customers see it beside the date at checkout, for example “Closed: Christmas”." />
    </EditorDialog>
  );
}

function ClosureItem({ group, booked, past }: { group: ClosureGroup; booked: BookedView; past: boolean }) {
  const days = group.ids.length;
  const label = groupLabel(group);
  const affected = past ? 0 : affectedOrders(group, booked);
  return (
    <li className="min-w-0 rounded-panel border border-line bg-white p-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-semibold break-anywhere text-espresso">{label}</p>
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-2 text-sm text-cocoa">
            <Badge tone={group.appliesTo === "ALL" ? "warning" : "info"} size="sm">
              {APPLIES_LABEL[group.appliesTo]}
            </Badge>
            {days > 1 ? <span>{pluralise(days, "day")}</span> : null}
            {group.reason ? <span className="min-w-0 break-anywhere">{group.reason}</span> : <span className="text-muted">No reason given</span>}
          </p>
        </div>
        <ConfirmAction
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Remove the closure on ${label}`} className="text-danger">
              <Trash2 aria-hidden="true" />
            </Button>
          }
          title={days > 1 ? `Reopen ${pluralise(days, "day")}?` : "Remove this closure?"}
          description={past ? `This removes the record of the closure on ${label}.` : `Customers will be able to choose ${label} at checkout again, as far as the other rules allow.`}
          confirmLabel={days > 1 ? "Remove closures" : "Remove closure"}
          action={() => (days === 1 && group.ids[0] ? deleteClosureAction({ id: group.ids[0] }) : deleteClosuresAction({ ids: group.ids }))}
          success={days > 1 ? `${pluralise(days, "day")} reopened` : "Closure removed"}
        />
      </div>
      {affected > 0 ? (
        <Alert tone="warning" className="mt-3">
          {pluralise(affected, "order")} {affected === 1 ? "is" : "are"} already booked for {days > 1 ? "these dates" : "this date"} and {affected === 1 ? "is" : "are"} not cancelled by the closure.{" "}
          <Link href={`/admin/orders?status=all&from=${group.from}&to=${group.to}`} className="font-semibold underline underline-offset-4">
            See the orders
          </Link>
        </Alert>
      ) : null}
    </li>
  );
}

/** Days the shop, delivery or pickup is closed. */
export function Closures({ closures, booked, today }: { closures: ClosureView[]; booked: BookedView; today: DateKey }) {
  const [adding, setAdding] = useState(false);
  const upcoming = groupClosures(closures.filter((closure) => compareDateKeys(closure.date, today) >= 0));
  const past = groupClosures(closures.filter((closure) => compareDateKeys(closure.date, today) < 0)).reverse();

  return (
    <Panel>
      <PanelHeader
        title="Closures"
        description="Holidays and other days you are closed. Customers cannot choose these dates at checkout, whatever the opening hours and time slots say."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Add a closure
          </Button>
        }
      />
      <div className="grid min-w-0 gap-4">
        {upcoming.length === 0 ? (
          <EmptyState icon={<CalendarOff />} title="No upcoming closures" description="Add public holidays and days off ahead of time so customers cannot book them." />
        ) : (
          <ul className="grid min-w-0 gap-3" aria-label="Upcoming closures">
            {upcoming.map((group) => (
              <ClosureItem key={group.ids.join("-")} group={group} booked={booked} past={false} />
            ))}
          </ul>
        )}
        {past.length > 0 ? (
          <details className="group min-w-0 rounded-panel border border-line">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-cocoa hover:text-espresso">Past closures ({past.length})</summary>
            <ul className="grid min-w-0 gap-3 px-4 pb-4" aria-label="Past closures">
              {past.slice(0, 30).map((group) => (
                <ClosureItem key={group.ids.join("-")} group={group} booked={booked} past />
              ))}
            </ul>
          </details>
        ) : null}
      </div>
      {adding ? <ClosureDialog today={today} onOpenChange={setAdding} /> : null}
    </Panel>
  );
}
