"use client";

import { MessageCircleQuestion, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteFaqAction, saveFaqAction } from "@/modules/content/admin-actions";
import { FAQ_GROUP_LABELS, FAQ_GROUPS, faqInputSchema, type Faq, type FaqGroup } from "@/modules/content/types";
import { pluralise } from "@/lib/utils";
import { EmptyState } from "@/components/data/empty-state";
import { SelectField, SwitchField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { ContentText } from "@/components/admin/content/fields";
import { ItemFormDialog, OFFLINE_MESSAGE, withoutDataPrefix } from "@/components/admin/content/item-dialog";
import { ItemRow, ReorderStatus, useReorder } from "@/components/admin/content/item-parts";

const GROUP_OPTIONS = FAQ_GROUPS.map((group) => ({ value: group, label: FAQ_GROUP_LABELS[group] }));

/** Questions grouped by topic, each topic in its own display order. */
export function FaqsManager({ items, homeSectionOn }: { items: Faq[]; /** Whether the homepage's questions section is switched on. */ homeSectionOn: boolean }) {
  const [editing, setEditing] = useState<{ key: number; item: Faq | null; group: FaqGroup } | null>(null);
  const [open, setOpen] = useState(false);

  const openEditor = (item: Faq | null, group: FaqGroup = "ordering") => {
    setEditing({ key: Date.now(), item, group: item?.group ?? group });
    setOpen(true);
  };

  const groups = FAQ_GROUPS.map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter((entry) => entry.items.length > 0);
  const visible = items.filter((item) => item.isPublished).length;
  const onHome = items.filter((item) => item.isPublished && item.showOnHome).length;

  return (
    <section aria-labelledby="faqs-heading" className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="faqs-heading" className="text-title">
            Frequently asked questions
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-cocoa">
            Shown on the{" "}
            <a href="/faq" target="_blank" rel="noreferrer" className="font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
              FAQ page
            </a>
            , grouped by topic in this order.{" "}
            {homeSectionOn
              ? "Visible questions marked “Also on the homepage” appear in the homepage’s short list, which shows the first six."
              : "The homepage’s questions section is turned off (Homepage tab), so none show there at the moment."}{" "}
            {pluralise(items.length, "question")} in all, {visible} visible{homeSectionOn ? `, ${onHome} on the homepage` : ""}.
          </p>
        </div>
        <Button onClick={() => openEditor(null)} className="self-start">
          <Plus aria-hidden="true" />
          Add question
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={<MessageCircleQuestion />}
          title="No questions yet"
          description="Answer the questions customers ask most: ordering, delivery, payments. The FAQ page shows a contact prompt until there are some."
          action={<Button onClick={() => openEditor(null)}>Add question</Button>}
        />
      ) : (
        <div className="grid min-w-0 gap-8">
          {groups.map((entry) => (
            <FaqGroupList key={entry.group} group={entry.group} items={entry.items} onEdit={(item) => openEditor(item)} onAdd={() => openEditor(null, entry.group)} />
          ))}
        </div>
      )}

      {editing ? <FaqDialog key={editing.key} open={open} onOpenChange={setOpen} item={editing.item} group={editing.group} /> : null}
    </section>
  );
}

function FaqGroupList({ group, items, onEdit, onAdd }: { group: FaqGroup; items: Faq[]; onEdit: (item: Faq) => void; onAdd: () => void }) {
  const label = FAQ_GROUP_LABELS[group];
  const { rows, move, live, saveState } = useReorder({
    items,
    kind: "faqs",
    idPrefix: `faq-${group}`,
    name: (item) => `“${item.question}”`,
    savedText: "Order saved. The FAQ page now follows it.",
  });

  return (
    <section aria-labelledby={`faq-group-${group}`} className="grid min-w-0 gap-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h3 id={`faq-group-${group}`} className="font-semibold break-anywhere text-espresso">
          {label} <span className="text-sm font-normal text-muted">({items.length})</span>
        </h3>
        <Button variant="ghost" size="sm" onClick={onAdd}>
          <Plus aria-hidden="true" />
          Add to this topic
        </Button>
      </div>
      <ReorderStatus text={live} failed={saveState === "failed"} />
      <ol aria-label={`${label} questions in display order`} className="grid min-w-0 gap-3">
        {rows.map((row, index) => (
          <ItemRow
            key={row.id}
            kind="faqs"
            idPrefix={`faq-${group}`}
            id={row.id}
            index={index}
            count={rows.length}
            label={`the question “${row.question}”`}
            sentenceLabel={`“${row.question}”`}
            isPublished={row.isPublished}
            onMove={(by) => move(index, by)}
            onEdit={() => onEdit(row)}
            deleteTitle="Delete this question?"
            deleteDescription={`“${row.question}” is removed from the FAQ page${row.showOnHome ? " and the homepage" : ""}. This cannot be undone.`}
            onDelete={() => deleteFaqAction({ id: row.id })}
            deleteSuccess="Question deleted"
          >
            <p className="font-semibold break-anywhere text-espresso">{row.question}</p>
            <p className="mt-1 line-clamp-2 text-sm break-anywhere text-cocoa">{row.answer}</p>
            {row.showOnHome ? (
              <p className="mt-1.5">
                <Badge tone="blush" size="sm">
                  Also on the homepage
                </Badge>
              </p>
            ) : null}
          </ItemRow>
        ))}
      </ol>
    </section>
  );
}

function FaqDialog({ open, onOpenChange, item, group }: { open: boolean; onOpenChange: (open: boolean) => void; item: Faq | null; group: FaqGroup }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(faqInputSchema, {
    defaultValues: item
      ? { question: item.question, answer: item.answer, group: item.group, showOnHome: item.showOnHome, isPublished: item.isPublished }
      : { question: "", answer: "", group, showOnHome: false, isPublished: true },
  });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await saveFaqAction({ id: item?.id ?? null, data: values });
          if (!result.ok) {
            applyActionErrors(form, withoutDataPrefix(result));
            toast.error(result.message);
            return;
          }
          toast.success(item ? "Question saved" : "Question added");
          onOpenChange(false);
          router.refresh();
        } catch {
          form.setError("root", { type: "server", message: OFFLINE_MESSAGE });
        } finally {
          resolve();
        }
      });
    }),
  );

  return (
    <ItemFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Edit question" : "Add a question"}
      description="Shown on the FAQ page under its topic, and on the homepage if you choose."
      pending={pending}
      onSubmit={submit}
      submitLabel={item ? "Save question" : "Add question"}
    >
      <ContentText form={form} name="question" label="Question" hint="Written the way a customer would ask it." max={200} />
      <ContentText form={form} name="answer" label="Answer" hint="Plain text. Leave a blank line between paragraphs." max={2000} multiline rows={6} />
      <SelectField form={form} name="group" label="Topic" options={GROUP_OPTIONS} hint="The heading it sits under on the FAQ page. A new question goes to the end of its topic." />
      <SwitchField form={form} name="showOnHome" label="Also on the homepage" hint="Adds it to the short list of questions near the bottom of the homepage." />
      <SwitchField form={form} name="isPublished" label="Show on the site" hint="Hidden questions stay here for later." />
      <FormRootError form={form} />
    </ItemFormDialog>
  );
}
