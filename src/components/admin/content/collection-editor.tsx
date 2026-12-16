"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { collectionContentSchema, type CollectionContent } from "@/modules/content/types";
import { useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ContentForm, type ContentStatus } from "@/components/admin/content/content-form";
import { ContentText, ImageField } from "@/components/admin/content/fields";
import { OrderButtons } from "@/components/admin/content/item-parts";

export type CollectionKey = "collection:cakes" | "collection:small-chops" | "collection:drinks";

/** Each collection's landing page (`components/shop/collection-page.tsx`). */
const COLLECTIONS: Record<CollectionKey, { path: string; name: string }> = {
  "collection:cakes": { path: "/cakes", name: "cakes" },
  "collection:small-chops": { path: "/small-chops", name: "small chops" },
  "collection:drinks": { path: "/drinks", name: "drinks" },
};

const MAX_HIGHLIGHTS = 4;

type CollectionForm = UseFormReturn<z.input<typeof collectionContentSchema>, unknown, CollectionContent>;

export interface CollectionEditorProps {
  contentKey: CollectionKey;
  published: CollectionContent;
  draft: CollectionContent | null;
  status: ContentStatus;
}

/** The words and photo at the top of a collection page (/cakes, /small-chops, /drinks) and its numbered highlights. */
export function CollectionEditor({ contentKey, published, draft, status }: CollectionEditorProps) {
  const form: CollectionForm = useZodForm(collectionContentSchema, { defaultValues: draft ?? published });
  const { path, name } = COLLECTIONS[contentKey];

  return (
    <ContentForm
      contentKey={contentKey}
      form={form}
      status={status}
      live={published}
      where={{ href: path, label: `View the ${name} page` }}
      publishedMessage={`The ${name} page (${path}) now shows these changes.`}
    >
      <Panel>
        <PanelHeader title={`Top of the ${name} page`} description={`The first thing visitors see on ${path}: the text sits above the shop and custom order buttons, the photo beside it.`} />
        <div className="grid min-w-0 gap-4">
          <ContentText form={form} name="eyebrow" label="Small line above the page heading" hint="In small capitals above the heading. Empty hides it." max={60} />
          <ContentText
            form={form}
            name="heading"
            label="Page heading"
            hint="The large heading at the top of the page. Also the page’s title in the browser tab and search results. Empty means the category’s name."
            max={140}
          />
          <ContentText
            form={form}
            name="intro"
            label="Introduction"
            hint="One paragraph under the heading; line breaks are not kept. Also the page’s description in search results."
            max={600}
            multiline
          />
          <ImageField
            form={form}
            name="image"
            purpose="content"
            label="Main photo"
            hint="Beside the heading on large screens, under it on phones, cropped to a landscape shape. Also used when the page is shared. Without a photo, the top of the page shows the text alone."
          />
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Highlights" description={`Numbered cards under the top of the page. Up to ${MAX_HIGHLIGHTS}; with none, that part of the page is hidden.`} />
        <HighlightsEditor form={form} />
      </Panel>

      <p className="text-sm text-muted">
        The products further down the page come from the catalogue, not from here: products marked Featured in this category come first (bestsellers when none are featured), then up to six more.
      </p>
    </ContentForm>
  );
}

function HighlightsEditor({ form }: { form: CollectionForm }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "highlights" });
  const [announcement, setAnnouncement] = useState("");
  const idBase = useId().replace(/:/g, "");

  const moveHighlight = (index: number, by: -1 | 1) => {
    const field = fields[index];
    const target = index + by;
    if (!field || target < 0 || target >= fields.length) return;
    move(index, target);
    setAnnouncement(`Highlight moved to position ${target + 1} of ${fields.length}.`);
    window.requestAnimationFrame(() => {
      // Ids are by position (field-array ids are random and would differ between server and browser).
      const pressed = document.getElementById(`${idBase}-${target}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`${idBase}-${target}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  return (
    <div className="grid min-w-0 gap-3">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {fields.length === 0 ? <p className="text-sm text-cocoa">No highlights yet: that part of the page is hidden.</p> : null}
      {fields.length > 0 ? (
        <ol aria-label="Highlights in display order" className="grid min-w-0 gap-3">
          {fields.map((field, index) => (
            <li key={field.id} className="grid min-w-0 gap-3 rounded-control border border-line p-3 sm:p-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-cocoa">Highlight {index + 1}</span>
                <span className="inline-flex items-center gap-1">
                  <OrderButtons idBase={`${idBase}-${index}`} index={index} count={fields.length} onMove={(by) => moveHighlight(index, by)} label={`highlight ${index + 1}`} />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove highlight ${index + 1}`}
                    className="text-danger"
                    onClick={() => {
                      remove(index);
                      setAnnouncement(`Highlight ${index + 1} removed.`);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </span>
              </div>
              <ContentText form={form} name={`highlights.${index}.title`} label="Title" hint="The card’s heading, under its number. A card without a title shows only the number." max={60} />
              <ContentText form={form} name={`highlights.${index}.body`} label="Text" hint="Optional. One or two sentences under the title." max={240} multiline />
            </li>
          ))}
        </ol>
      ) : null}
      {fields.length < MAX_HIGHLIGHTS ? (
        <Button
          variant="ghost"
          className="justify-self-start"
          onClick={() => {
            append({ title: "", body: "" });
            setAnnouncement(`Highlight ${fields.length + 1} added.`);
          }}
        >
          <Plus aria-hidden="true" />
          Add a highlight
        </Button>
      ) : (
        <p className="text-sm text-muted">Four highlights is the most the page shows.</p>
      )}
    </div>
  );
}
