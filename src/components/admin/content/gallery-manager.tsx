"use client";

import { Images, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { mediaImageSchema, type MediaImage } from "@/modules/catalog/types";
import { deleteGalleryItemAction, saveGalleryItemAction } from "@/modules/content/admin-actions";
import { GALLERY_TAG_LABELS, GALLERY_TAGS, galleryItemInputSchema, type GalleryItem } from "@/modules/content/types";
import { pluralise } from "@/lib/utils";
import { MediaImg } from "@/components/brand/media-image";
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

const TAG_OPTIONS = GALLERY_TAGS.map((tag) => ({ value: tag, label: GALLERY_TAG_LABELS[tag] }));

/** The photo is required; checked here so an empty uploader says so in words. */
const galleryFormSchema = galleryItemInputSchema.extend({
  image: mediaImageSchema.nullable().refine((value) => value !== null, "Add a photo"),
});

function photoName(item: GalleryItem): string {
  return item.caption ? `the photo “${item.caption}”` : "this photo";
}

export interface GalleryManagerProps {
  items: GalleryItem[];
  /** True on the live (production) site, where seeded samples are never shown to visitors. */
  samplesHidden: boolean;
  /** Whether the homepage's gallery section is switched on. */
  homeSectionOn: boolean;
}

/** Gallery photos in display order: add, edit, show or hide, reorder and delete. */
export function GalleryManager({ items, samplesHidden, homeSectionOn }: GalleryManagerProps) {
  const { rows, move, live, saveState } = useReorder({
    items,
    kind: "gallery",
    idPrefix: "gallery",
    name: (item) => (item.caption ? `“${item.caption}”` : "The photo"),
    savedText: "Order saved. The gallery page and homepage now follow it.",
  });
  const [editing, setEditing] = useState<{ key: number; item: GalleryItem | null } | null>(null);
  const [open, setOpen] = useState(false);

  const openEditor = (item: GalleryItem | null) => {
    setEditing({ key: Date.now(), item });
    setOpen(true);
  };

  const samples = items.filter((item) => item.isSample).length;
  const visible = rows.filter((row) => row.isPublished && !(samplesHidden && row.isSample));
  // The homepage shows the first five photos visitors can see; with fewer than five, the first three.
  const homeCount = visible.length >= 5 ? 5 : Math.min(visible.length, 3);
  const onHomepage = new Set(homeSectionOn ? visible.slice(0, homeCount).map((row) => row.id) : []);

  return (
    <section aria-labelledby="gallery-heading" className="grid min-w-0 gap-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="gallery-heading" className="text-title">
            Gallery photos
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-cocoa">
            Shown on the{" "}
            <a href="/gallery" target="_blank" rel="noreferrer" className="font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
              gallery page
            </a>{" "}
            in this order.{" "}
            {homeSectionOn ? "The homepage shows the first five visible photos, or the first three when fewer than five are visible." : "The homepage’s gallery section is turned off (Homepage tab), so no photos show there."}{" "}
            {pluralise(items.length, "photo")} in all, {visible.length} visible to visitors.
          </p>
        </div>
        <Button onClick={() => openEditor(null)} className="self-start">
          <Plus aria-hidden="true" />
          Add photo
        </Button>
      </div>

      {samples > 0 ? (
        <Alert tone="info" title={`${pluralise(samples, "sample photo")} from the demo data`}>
          Photos marked Sample are placeholders. {samplesHidden ? "They are never shown to visitors on the live site." : "They are labelled on the site while it is in development and are never shown once it runs live."} To replace one, edit it, upload your own photo and write your own caption: saving turns it into your photo. Or delete it.
        </Alert>
      ) : null}

      <ReorderStatus text={live} failed={saveState === "failed"} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<Images />}
          title="No gallery photos yet"
          description="Photos you add appear on the gallery page, and the first few on the homepage."
          action={<Button onClick={() => openEditor(null)}>Add photo</Button>}
        />
      ) : (
        <ol aria-label="Gallery photos in display order" className="grid min-w-0 gap-3">
          {rows.map((row, index) => (
            <ItemRow
              key={row.id}
              kind="gallery"
              idPrefix="gallery"
              id={row.id}
              index={index}
              count={rows.length}
              label={photoName(row)}
              sentenceLabel={row.caption ? `“${row.caption}”` : "The photo"}
              isPublished={row.isPublished}
              onMove={(by) => move(index, by)}
              onEdit={() => openEditor(row)}
              deleteTitle="Delete this photo?"
              deleteDescription={`${row.caption ? `“${row.caption}” is` : "The photo is"} removed from the gallery page and the homepage. This cannot be undone.`}
              onDelete={() => deleteGalleryItemAction({ id: row.id })}
              deleteSuccess="Photo deleted"
              thumbnail={
                <span className="relative size-16 shrink-0 overflow-hidden rounded-control border border-line bg-blush">
                  <MediaImg image={row.image} sizes="64px" fill alt="" />
                </span>
              }
            >
              <p className={row.caption ? "font-semibold break-anywhere text-espresso" : "text-muted"}>{row.caption || "No caption"}</p>
              <p className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-cocoa">
                <span>{GALLERY_TAG_LABELS[row.tag]}</span>
                {row.isSample ? <SampleBadge /> : null}
                {onHomepage.has(row.id) ? (
                  <Badge tone="blush" size="sm">
                    On the homepage
                  </Badge>
                ) : null}
              </p>
              {row.image.alt ? null : <p className="mt-1 text-xs text-warning">No description for screen readers yet.</p>}
            </ItemRow>
          ))}
        </ol>
      )}

      {editing ? <GalleryDialog key={editing.key} open={open} onOpenChange={setOpen} item={editing.item} /> : null}
    </section>
  );
}

function GalleryDialog({ open, onOpenChange, item }: { open: boolean; onOpenChange: (open: boolean) => void; item: GalleryItem | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(galleryFormSchema, {
    defaultValues: item ? { image: item.image, caption: item.caption, tag: item.tag, isPublished: item.isPublished } : { image: null, caption: "", tag: "cakes", isPublished: true },
  });

  const submit = form.handleSubmit((values) =>
    new Promise<void>((resolve) => {
      start(async () => {
        try {
          const result = await saveGalleryItemAction({ id: item?.id ?? null, data: { ...values, image: values.image as MediaImage } });
          if (!result.ok) {
            applyActionErrors(form, withoutDataPrefix(result));
            toast.error(result.message);
            return;
          }
          toast.success(item ? "Photo saved" : "Photo added to the gallery");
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
      title={item ? "Edit gallery photo" : "Add a gallery photo"}
      description="Shown on the gallery page, and on the homepage when it is among the first five."
      pending={pending}
      onSubmit={submit}
      submitLabel={item ? "Save photo" : "Add photo"}
    >
      {item?.isSample ? (
        <Alert tone="info" title="This is a sample">
          Replace the photo and caption with your own. Saving makes it your photo, and it will then be shown on the live site.
        </Alert>
      ) : null}
      <ImageField form={form} name="image" purpose="gallery" label="Photo" hint="JPEG, PNG or WebP. Describe what it shows for people using screen readers." />
      <ContentText form={form} name="caption" label="Caption" hint="Shown under the photo on the gallery page." max={160} />
      <SelectField form={form} name="tag" label="Occasion" options={TAG_OPTIONS} hint="Visitors can filter the gallery page by occasion." />
      <SwitchField form={form} name="isPublished" label="Show on the site" hint="Hidden photos stay here for later." />
      <FormRootError form={form} />
    </ItemFormDialog>
  );
}
