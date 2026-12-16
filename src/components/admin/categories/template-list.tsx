"use client";

import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatInstant } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { pluralise } from "@/lib/utils";
import { OPTION_KIND_LABELS, type OptionChoice } from "@/modules/catalog/types";
import { deleteOptionTemplateAction } from "@/modules/catalog/admin-actions";
import { EmptyState } from "@/components/data/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/admin/catalog/shared";
import { TemplateSheet } from "@/components/admin/categories/template-sheet";
import type { TemplateRow } from "@/components/admin/categories/types";

const PREVIEW_CHOICES = 6;

function choicePrice(choice: OptionChoice): string | null {
  if (!choice.priceDelta) return null;
  return choice.priceMode === "percent" ? `+${choice.priceDelta}%` : `+${formatMoney(choice.priceDelta)}`;
}

/** Saved option templates: what each offers, how many products copied it, and edit or delete. */
export function TemplateList({ templates, canWrite }: { templates: TemplateRow[]; canWrite: boolean }) {
  const [editing, setEditing] = useState<{ key: number; template: TemplateRow | null } | null>(null);
  const [open, setOpen] = useState(false);

  const openEditor = (template: TemplateRow | null) => {
    setEditing({ key: Date.now(), template });
    setOpen(true);
  };

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-center 2xs:justify-between">
        <p className="max-w-2xl text-sm text-cocoa">
          {pluralise(templates.length, "template")}. The product editor&apos;s &ldquo;Copy from a template&rdquo; menu offers these; each product keeps its own copy.
        </p>
        {canWrite ? (
          <Button onClick={() => openEditor(null)}>
            <Plus aria-hidden="true" />
            New template
          </Button>
        ) : null}
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={<ListChecks />}
          title="No option templates yet"
          description="Save options you use on many products, such as cake flavours or a message on the cake, so staff can add them in one step."
          action={canWrite ? <Button onClick={() => openEditor(null)}>New template</Button> : undefined}
        />
      ) : (
        <ul aria-label="Option templates" className="grid min-w-0 gap-3 lg:grid-cols-2">
          {templates.map((template) => (
            <TemplateItem key={template.id} template={template} canWrite={canWrite} onEdit={() => openEditor(template)} />
          ))}
        </ul>
      )}

      {editing ? <TemplateSheet key={editing.key} open={open} onOpenChange={setOpen} template={editing.template} /> : null}
    </div>
  );
}

function TemplateItem({ template, canWrite, onEdit }: { template: TemplateRow; canWrite: boolean; onEdit: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { group } = template;
  const choices = group.choices;
  const shown = choices.slice(0, PREVIEW_CHOICES);

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-panel border border-line bg-white p-4">
      <div className="min-w-0">
        <p className="font-semibold break-anywhere text-espresso">{template.name}</p>
        <p className="mt-0.5 text-sm break-anywhere text-cocoa">
          Customers see &ldquo;{group.label}&rdquo;
          {group.helpText ? <span className="text-muted"> · {group.helpText}</span> : null}
        </p>
        <p className="mt-2 flex min-w-0 flex-wrap gap-1.5">
          <Badge size="sm">{OPTION_KIND_LABELS[group.kind]}</Badge>
          {group.required ? (
            <Badge size="sm" tone="blush">
              Required
            </Badge>
          ) : null}
          {group.priceDelta ? (
            <Badge size="sm" tone="champagne">
              +{formatMoney(group.priceDelta)}
            </Badge>
          ) : null}
        </p>
      </div>

      {shown.length > 0 ? (
        <ul aria-label={`Choices in ${template.name}`} className="flex min-w-0 flex-wrap gap-1.5">
          {shown.map((choice) => {
            const price = choicePrice(choice);
            return (
              <li key={choice.id} className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-espresso">
                {choice.swatch ? <span aria-hidden="true" className="size-3 shrink-0 rounded-full border border-line-strong" style={{ backgroundColor: choice.swatch }} /> : null}
                <span className="min-w-0 break-anywhere">{choice.label}</span>
                {price ? <span className="text-muted">{price}</span> : null}
                {choice.isActive ? null : <span className="text-muted">(off)</span>}
              </li>
            );
          })}
          {choices.length > shown.length ? <li className="inline-flex items-center px-1 text-xs text-muted">and {choices.length - shown.length} more</li> : null}
        </ul>
      ) : null}

      <p className="text-xs text-muted">
        {template.copies > 0 ? `Copied to ${pluralise(template.copies, "product")}` : "Not copied to any product yet"} · Updated {formatInstant(template.updatedAt, "date")}
      </p>

      {canWrite ? (
        <div className="mt-auto flex min-w-0 flex-wrap items-center gap-2 border-t border-line pt-3">
          <Button variant="secondary" size="sm" className="min-h-11" onClick={onEdit} aria-label={`Edit ${template.name}`}>
            <Pencil aria-hidden="true" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" className="min-h-11 text-danger" onClick={() => setConfirmDelete(true)} aria-label={`Delete ${template.name}`}>
            <Trash2 aria-hidden="true" />
            Delete
          </Button>
          <ConfirmAction
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={`Delete ${template.name}?`}
            description={
              template.copies > 0
                ? `It disappears from the product editor's template menu. The ${pluralise(template.copies, "product")} that copied it keep their own option unchanged.`
                : "It disappears from the product editor's template menu. This cannot be undone."
            }
            confirmLabel="Delete template"
            action={() => deleteOptionTemplateAction({ id: template.id })}
            success={`${template.name} deleted`}
          />
        </div>
      ) : null}
    </li>
  );
}
