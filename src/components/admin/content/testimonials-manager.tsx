"use client";

import { MessageSquareQuote, Plus, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteTestimonialAction, saveTestimonialAction } from "@/modules/content/admin-actions";
import { testimonialInputSchema, type Testimonial } from "@/modules/content/types";
import { pluralise } from "@/lib/utils";
import { EmptyState } from "@/components/data/empty-state";
import { SelectField, SwitchField } from "@/components/forms/field";
import { applyActionErrors, FormRootError, useZodForm } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { SampleBadge } from "@/components/admin/catalog/shared";
import { ContentText, ImageField } from "@/components/admin/content/fields";
import { ItemFormDialog, OFFLINE_MESSAGE, withoutDataPrefix } from "@/components/admin/content/item-dialog";
import { ItemRow, ReorderStatus, useReorder } from "@/components/admin/content/item-parts";

const RATING_OPTIONS = [5, 4, 3, 2, 1].map((value) => ({ value: String(value), label: `${value} ${value === 1 ? "star" : "stars"}` }));

export interface TestimonialsManagerProps {
  items: Testimonial[];
  /** True on the live (production) site, where seeded samples are never shown to visitors. */
  samplesHidden: boolean;
  /** Whether the homepage's testimonials section is switched on. */
  homeSectionOn: boolean;
}

/** Customer testimonials in display order: add, edit, show or hide, reorder and delete. */
export function TestimonialsManager({ items, samplesHidden, homeSectionOn }: TestimonialsManagerProps) {
  const { rows, move, live, saveState } = useReorder({
    items,
    kind: "testimonials",
    idPrefix: "testimonial",
    name: (item) => `The testimonial from ${item.authorName}`,
    savedText: "Order saved. The homepage now follows it.",
  });
  const [editing, setEditing] = useState<{ key: number; item: Testimonial | null } | null>(null);
  const [open, setOpen] = useState(false);

  const openEditor = (item: Testimonial | null) => {
    setEditing({ key: Date.now(), item });
    setOpen(true);
  };

  const samples = items.filter((item) => item.isSample).length;
  const visible = rows.filter((row) => row.isPublished && !(samplesHidden && row.isSample));
  const onHomepage = new Set(homeSectionOn ? visible.slice(0, 3).map((row) => row.id) : []);

  return (
    <section aria-labelledby="testimonials-heading" className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="testimonials-heading" className="text-title">
            Testimonials
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-cocoa">
            {homeSectionOn
              ? "Shown on the homepage: the first three visible testimonials, in this order. "
              : "Testimonials appear only on the homepage, and its testimonials section is turned off (Homepage tab), so none show at the moment. "}
            Only publish words a customer said, with their permission. {pluralise(items.length, "testimonial")} in all, {visible.length} visible to visitors.
          </p>
        </div>
        <Button onClick={() => openEditor(null)} className="self-start">
          <Plus aria-hidden="true" />
          Add testimonial
        </Button>
      </div>

      {samples > 0 ? (
        <Alert tone="info" title={`${pluralise(samples, "sample testimonial")} from the demo data`}>
          Testimonials marked Sample are placeholders, not real customers. {samplesHidden ? "They are never shown to visitors on the live site." : "They are labelled on the site while it is in development and are never shown once it runs live."} To replace one, edit it with a real customer&rsquo;s words and name: saving makes it yours. Or delete it.
        </Alert>
      ) : null}

      <ReorderStatus text={live} failed={saveState === "failed"} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<MessageSquareQuote />}
          title="No testimonials yet"
          description="Add what customers have said about their orders. The homepage section stays hidden until there is at least one."
          action={<Button onClick={() => openEditor(null)}>Add testimonial</Button>}
        />
      ) : (
        <ol aria-label="Testimonials in display order" className="grid min-w-0 gap-3">
          {rows.map((row, index) => (
            <ItemRow
              key={row.id}
              kind="testimonials"
              idPrefix="testimonial"
              id={row.id}
              index={index}
              count={rows.length}
              label={`the testimonial from ${row.authorName}`}
              sentenceLabel={`The testimonial from ${row.authorName}`}
              isPublished={row.isPublished}
              onMove={(by) => move(index, by)}
              onEdit={() => openEditor(row)}
              deleteTitle="Delete this testimonial?"
              deleteDescription={`The testimonial from ${row.authorName} is removed from the homepage. This cannot be undone.`}
              onDelete={() => deleteTestimonialAction({ id: row.id })}
              deleteSuccess="Testimonial deleted"
            >
              <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="font-semibold break-anywhere text-espresso">{row.authorName}</span>
                {row.authorDetail ? <span className="text-sm break-anywhere text-cocoa">{row.authorDetail}</span> : null}
              </p>
              <p className="mt-1 line-clamp-2 text-sm break-anywhere text-cocoa">&ldquo;{row.quote}&rdquo;</p>
              <p className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-cocoa">
                <span className="inline-flex items-center gap-1">
                  <Star aria-hidden="true" className="size-3.5 fill-current text-champagne-ink" />
                  {row.rating} of 5
                </span>
                {row.isSample ? <SampleBadge /> : null}
                {onHomepage.has(row.id) ? (
                  <Badge tone="blush" size="sm">
                    On the homepage
                  </Badge>
                ) : null}
              </p>
            </ItemRow>
          ))}
        </ol>
      )}

      {editing ? <TestimonialDialog key={editing.key} open={open} onOpenChange={setOpen} item={editing.item} /> : null}
    </section>
  );
}

function TestimonialDialog({ open, onOpenChange, item }: { open: boolean; onOpenChange: (open: boolean) => void; item: Testimonial | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(testimonialInputSchema, {
    defaultValues: item
      ? { quote: item.quote, authorName: item.authorName, authorDetail: item.authorDetail, rating: item.rating, image: item.image, isPublished: item.isPublished }
      : { quote: "", authorName: "", authorDetail: "", rating: 5, image: null, isPublished: true },
  });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await saveTestimonialAction({ id: item?.id ?? null, data: values });
          if (!result.ok) {
            applyActionErrors(form, withoutDataPrefix(result));
            toast.error(result.message);
            return;
          }
          toast.success(item ? "Testimonial saved" : "Testimonial added");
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
      title={item ? "Edit testimonial" : "Add a testimonial"}
      description="Shown on the homepage when it is among the first three visible testimonials."
      pending={pending}
      onSubmit={submit}
      submitLabel={item ? "Save testimonial" : "Add testimonial"}
    >
      {item?.isSample ? (
        <Alert tone="info" title="This is a sample">
          Replace the words and name with a real customer&rsquo;s. Saving makes it yours, and it will then be shown on the live site.
        </Alert>
      ) : null}
      <ContentText form={form} name="quote" label="What the customer said" hint="Shown in quotation marks under the stars. At least 10 characters." max={600} multiline rows={4} />
      <ContentText form={form} name="authorName" label="Customer’s name" hint="Shown under the quote, for example “Adaeze O.”" max={80} />
      <ContentText form={form} name="authorDetail" label="Occasion or detail" hint="Optional line under the name, for example “30th birthday, Lekki”." max={80} />
      <SelectField form={form} name="rating" label="Star rating" options={RATING_OPTIONS} registerOptions={{ setValueAs: (value: unknown) => Number(value) }} hint="Shown as stars above the quote." />
      <ImageField
        form={form}
        name="image"
        purpose="testimonial"
        label="Customer photo"
        hint="Optional. Shown in the round button that picks this testimonial and in the photo card beside the quote. Without one, the button shows the customer’s initials and the card shows a photo from the shop."
      />
      <SwitchField form={form} name="isPublished" label="Show on the site" hint="Hidden testimonials stay here for later." />
      <FormRootError form={form} />
    </ItemFormDialog>
  );
}
