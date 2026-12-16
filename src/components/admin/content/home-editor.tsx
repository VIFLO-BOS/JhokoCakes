"use client";

import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Controller, get, useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { HOME_SECTION_KEYS, HOME_SECTION_LABELS, homeContentSchema, type HomeContent, type HomeSection, type HomeSectionKey } from "@/modules/content/types";
import { SwitchField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ProductPicker, type PickerProduct } from "@/components/admin/catalog/product-picker";
import { ContentForm, type ContentStatus } from "@/components/admin/content/content-form";
import { ContentText, ImageField, NotShownNote } from "@/components/admin/content/fields";
import { OrderButtons } from "@/components/admin/content/item-parts";

type HomeValues = z.input<typeof homeContentSchema>;
type HomeForm = UseFormReturn<HomeValues, unknown, HomeContent>;

/** The parts of a homepage section the storefront can show. */
type SectionField = "eyebrow" | "heading" | "body" | "cta" | "image" | "productIds" | "stats";
const ALL_FIELDS: SectionField[] = ["eyebrow", "heading", "body", "cta", "image", "productIds", "stats"];

const FIELD_NAMES: Record<SectionField, string> = {
  eyebrow: "the small line above the heading",
  heading: "the heading",
  body: "the text under the heading",
  cta: "the button",
  image: "the photo",
  productIds: "hand-picked products",
  stats: "figures",
};

/**
 * What each section shows on the homepage (from `components/home/sections.tsx`), so every field
 * can say whether visitors will see it.
 */
const SECTION_INFO: Record<HomeSectionKey, { shows: string; fields: SectionField[]; imageHint?: string; body?: "paragraphs" }> = {
  categories: { shows: "Cards for each active shop category, with their photos (edit those under Categories).", fields: ["eyebrow", "heading", "body"] },
  bestsellers: { shows: "Up to three products marked Bestseller (set on each product).", fields: ["eyebrow", "heading", "body", "cta"] },
  signature: { shows: "Large cards for the products you pick below; with none picked, up to four featured cakes.", fields: ["eyebrow", "heading", "body", "cta", "productIds"] },
  custom: {
    shows: "A dark panel inviting visitors to design a custom cake.",
    fields: ["eyebrow", "heading", "body", "cta", "image"],
    imageHint: "Beside the text. Also shown beside the sign-in and registration forms on large screens.",
  },
  small_chops: { shows: "Four products from the Small chops category.", fields: ["eyebrow", "heading", "body", "cta", "image"], imageHint: "Under the text, on large screens only." },
  drinks: { shows: "Four products from the Drinks category.", fields: ["eyebrow", "heading", "body", "cta", "image"], imageHint: "Under the text, on large screens only." },
  story: { shows: "A short introduction to the bakery, with a photo and optional figures.", fields: ["eyebrow", "heading", "body", "cta", "image", "stats"], imageHint: "Beside the story.", body: "paragraphs" },
  testimonials: { shows: "The first three visible testimonials (Testimonials tab). Hidden while there are none.", fields: ["eyebrow", "heading"] },
  gallery: { shows: "The first six visible gallery photos (Gallery tab). Hidden while fewer than three are visible.", fields: ["eyebrow", "heading", "cta"] },
  catering: {
    shows: "An invitation to plan an event. With a photo, the text sits over it; without one, it is a pink panel.",
    fields: ["eyebrow", "heading", "body", "cta", "image"],
    imageHint: "Full width, with the text over it. Choose a photo with a calm area at the bottom left.",
  },
  newsletter: { shows: "The newsletter sign-up form.", fields: ["eyebrow", "heading", "body"] },
  faq: { shows: "Questions marked “Also on the homepage” (FAQs tab). Hidden while there are none.", fields: ["eyebrow", "heading", "cta"] },
};

function joinWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export interface HomeEditorProps {
  published: HomeContent;
  draft: HomeContent | null;
  status: ContentStatus;
  /** The built-in wording for each section, used when a removed section is added back. */
  sectionDefaults: HomeSection[];
  products: PickerProduct[];
}

/** Every field of the homepage content: the top of the page and the sections below it. */
export function HomeEditor({ published, draft, status, sectionDefaults, products }: HomeEditorProps) {
  const form: HomeForm = useZodForm(homeContentSchema, { defaultValues: draft ?? published });

  return (
    <ContentForm
      contentKey="home"
      form={form}
      status={status}
      live={published}
      where={{ href: "/", label: "View the homepage" }}
      publishedMessage="The homepage now shows these changes."
    >
      <HeroPanel form={form} />
      <SectionsPanel form={form} sectionDefaults={sectionDefaults} products={products} />
    </ContentForm>
  );
}

function HeroPanel({ form }: { form: HomeForm }) {
  return (
    <Panel>
      <PanelHeader title="Top of the homepage" description="The first thing visitors see: a headline, a short introduction, two buttons and a large photo." />
      <div className="grid min-w-0 gap-4">
        <ContentText form={form} name="hero.eyebrow" label="Small line above the headline" hint="For example “Handcrafted to order”." max={60} />
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <ContentText form={form} name="hero.heading" label="Headline" hint="The large heading at the top of the homepage." max={90} />
          <ContentText form={form} name="hero.headingAccent" label="Headline, second part" hint="Follows the headline in italics. Leave empty for none." max={60} />
        </div>
        <ContentText form={form} name="hero.body" label="Introduction" hint="The paragraph under the headline." max={300} multiline />
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <ContentText form={form} name="hero.primaryCtaLabel" label="Main button text" hint="The dark button. Keep it short: long labels are cut off on small phones. Empty hides it." max={40} />
          <ContentText form={form} name="hero.primaryCtaHref" label="Main button link" hint="A page on this site, such as /shop. Empty means /shop." max={200} link />
          <ContentText form={form} name="hero.secondaryCtaLabel" label="Second button text" hint="The outlined button beside it. Empty hides it." max={40} />
          <ContentText form={form} name="hero.secondaryCtaHref" label="Second button link" hint="Empty means /custom-order." max={200} link />
        </div>
        <ImageField
          form={form}
          name="hero.image"
          purpose="content"
          label="Large photo under the buttons"
          hint="A wide photo; it is cropped to a panorama. Also shown beside the sign-in and registration forms when the custom cake section has no photo."
        />
      </div>
    </Panel>
  );
}

function SectionsPanel({ form, sectionDefaults, products }: { form: HomeForm; sectionDefaults: HomeSection[]; products: PickerProduct[] }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "sections" });
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");
  const addId = useId();
  const sections = useWatch({ control: form.control, name: "sections" });
  const present = new Set((sections ?? []).map((section) => section.key));
  const missing = HOME_SECTION_KEYS.filter((key) => !present.has(key));
  const [toAdd, setToAdd] = useState<HomeSectionKey | "">("");
  const chosen = toAdd && missing.includes(toAdd) ? toAdd : (missing[0] ?? "");

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const expand = (id: string) => setExpanded((current) => (current.has(id) ? current : new Set(current).add(id)));

  const moveSection = (index: number, by: -1 | 1) => {
    const field = fields[index];
    const target = index + by;
    if (!field || target < 0 || target >= fields.length) return;
    move(index, target);
    setAnnouncement(`${HOME_SECTION_LABELS[field.key]} moved to position ${target + 1} of ${fields.length}.`);
    window.requestAnimationFrame(() => {
      const pressed = document.getElementById(`home-section-${field.key}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`home-section-${field.key}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  const removeSection = (index: number) => {
    const field = fields[index];
    if (!field) return;
    remove(index);
    setAnnouncement(`${HOME_SECTION_LABELS[field.key]} removed. Add it back from the list under the sections; nothing changes on the site until you publish.`);
    window.requestAnimationFrame(() => document.getElementById(`${addId}-select`)?.focus());
  };

  const addSection = () => {
    if (!chosen) return;
    const base = sectionDefaults.find((section) => section.key === chosen);
    append(base ?? { key: chosen, enabled: true, eyebrow: "", heading: HOME_SECTION_LABELS[chosen], body: "", ctaLabel: "", ctaHref: "", image: null, productIds: [], stats: [] });
    setAnnouncement(`${HOME_SECTION_LABELS[chosen]} added at the end of the page with its built-in wording.`);
    setToAdd("");
  };

  return (
    <Panel>
      <PanelHeader
        title="Homepage sections"
        description="Shown in this order below the top of the page. Turn a section off to take it off the homepage without losing its words. A section with nothing to show (no products, no testimonials) is left out on its own."
      />
      <p role="status" aria-live="polite" className="mb-3 min-h-5 text-sm text-muted">
        {announcement}
      </p>
      <ol aria-label="Homepage sections in display order" className="grid min-w-0 gap-3">
        {fields.map((field, index) => (
          <SectionCard
            key={field.id}
            form={form}
            index={index}
            sectionKey={field.key}
            count={fields.length}
            open={expanded.has(field.id)}
            onToggle={() => toggle(field.id)}
            onExpand={() => expand(field.id)}
            onMove={(by) => moveSection(index, by)}
            onRemove={() => removeSection(index)}
            products={products}
          />
        ))}
      </ol>
      {fields.length === 0 ? <p className="text-sm text-cocoa">No sections: the homepage shows only the top of the page.</p> : null}

      <div className="mt-5 flex min-w-0 flex-col gap-2 border-t border-line pt-4">
        <Label htmlFor={`${addId}-select`}>Add a section</Label>
        {missing.length === 0 ? (
          <p className="text-sm text-muted">Every kind of section is already on the page. Each can appear once.</p>
        ) : (
          <div className="flex min-w-0 flex-col gap-2 xs:flex-row xs:items-center">
            <NativeSelect id={`${addId}-select`} value={chosen} onChange={(event) => setToAdd(event.target.value as HomeSectionKey)} wrapperClassName="xs:max-w-xs">
              {missing.map((key) => (
                <option key={key} value={key}>
                  {HOME_SECTION_LABELS[key]}
                </option>
              ))}
            </NativeSelect>
            <Button variant="secondary" onClick={addSection}>
              <Plus aria-hidden="true" />
              Add section
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

interface SectionCardProps {
  form: HomeForm;
  index: number;
  sectionKey: HomeSectionKey;
  count: number;
  open: boolean;
  onToggle: () => void;
  /** Opens the section (when it holds an error, so the problem can be seen). */
  onExpand: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  products: PickerProduct[];
}

function SectionCard({ form, index, sectionKey, count, open, onToggle, onExpand, onMove, onRemove, products }: SectionCardProps) {
  const label = HOME_SECTION_LABELS[sectionKey];
  const info = SECTION_INFO[sectionKey];
  const enabled = useWatch({ control: form.control, name: `sections.${index}.enabled` });
  const heading = useWatch({ control: form.control, name: `sections.${index}.heading` });
  const hasErrors = Boolean(get(form.formState.errors, `sections.${index}`));
  const isOpen = open;
  // A section with a problem opens so the problem can be seen; staff can close it again.
  useEffect(() => {
    if (hasErrors) onExpand();
    // Runs only when the error appears, not on every render.
  }, [hasErrors]);
  // Ids come from the section key: field-array ids are random and would differ between server and browser.
  const bodyId = `home-section-${sectionKey}-fields`;
  const unused = ALL_FIELDS.filter((name) => !info.fields.includes(name));

  const renderField = (name: SectionField) => {
    const base = `sections.${index}` as const;
    switch (name) {
      case "eyebrow":
        return <ContentText key={name} form={form} name={`${base}.eyebrow`} label="Small line above the heading" max={60} />;
      case "heading":
        return <ContentText key={name} form={form} name={`${base}.heading`} label="Heading" max={140} />;
      case "body":
        return (
          <ContentText
            key={name}
            form={form}
            name={`${base}.body`}
            label="Text under the heading"
            hint={info.body === "paragraphs" ? "Plain text. Leave a blank line between paragraphs." : "One short paragraph."}
            max={700}
            multiline
            rows={info.body === "paragraphs" ? 5 : 3}
          />
        );
      case "cta":
        return (
          <div key={name} className="grid min-w-0 gap-4 lg:grid-cols-2">
            <ContentText form={form} name={`${base}.ctaLabel`} label="Button text" hint="The button shows only when it has both text and a link. Keep it short." max={40} />
            <ContentText form={form} name={`${base}.ctaHref`} label="Button link" hint="A page on this site, such as /shop." max={200} link />
          </div>
        );
      case "image":
        return <ImageField key={name} form={form} name={`${base}.image`} purpose="content" label="Photo" hint={info.imageHint ?? "Optional."} />;
      case "productIds":
        return (
          <Controller
            key={name}
            control={form.control}
            name={`${base}.productIds`}
            render={({ field, fieldState }) => (
              <ProductPicker
                value={field.value ?? []}
                onChange={field.onChange}
                options={products}
                label="Hand-picked products"
                hint={info.fields.includes("productIds") ? "In the order shown on the page. The section shows the first four." : undefined}
                max={12}
                error={fieldState.error?.message}
              />
            )}
          />
        );
      case "stats":
        return <StatsEditor key={name} form={form} sectionIndex={index} idBase={`home-section-${sectionKey}-stat`} />;
    }
  };

  return (
    <li className="@container min-w-0 rounded-panel border border-line bg-white">
      <div className="flex min-w-0 flex-col gap-3 p-4 @xl:flex-row @xl:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="hidden w-5 shrink-0 pt-0.5 text-right text-sm text-muted tabular-nums @xs:block">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="flex min-w-0 flex-wrap items-center gap-2 font-semibold break-anywhere text-espresso">
              {label}
              {enabled === false ? (
                <Badge tone="neutral" size="sm">
                  Turned off
                </Badge>
              ) : null}
              {hasErrors ? (
                <Badge tone="danger" size="sm">
                  Needs attention
                </Badge>
              ) : null}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-sm break-anywhere text-cocoa">{heading || "No heading"}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <Button variant="secondary" size="sm" aria-expanded={isOpen} aria-controls={bodyId} aria-label={`${isOpen ? "Close" : "Edit"} the ${label} section`} onClick={onToggle}>
            {isOpen ? "Close" : "Edit"}
          </Button>
          <OrderButtons idBase={`home-section-${sectionKey}`} index={index} count={count} onMove={onMove} label={`the ${label} section`} />
          <Button variant="ghost" size="icon" aria-label={`Remove the ${label} section`} onClick={onRemove} className="text-danger">
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>

      {isOpen ? (
        <div id={bodyId} className="grid min-w-0 gap-4 border-t border-line p-4">
          <SwitchField form={form} name={`sections.${index}.enabled`} label="Show this section on the homepage" hint={info.shows} />
          {info.fields.map(renderField)}
          {unused.length > 0 ? (
            <div className="grid min-w-0 gap-4 rounded-panel border border-dashed border-line-strong p-3 sm:p-4">
              <NotShownNote>
                This section does not show {joinWords(unused.map((name) => FIELD_NAMES[name]))} on the site yet. These fields are kept, so anything saved here is ready if it ever does.
              </NotShownNote>
              {unused.map(renderField)}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function StatsEditor({ form, sectionIndex, idBase }: { form: HomeForm; sectionIndex: number; idBase: string }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: `sections.${sectionIndex}.stats` });
  const [announcement, setAnnouncement] = useState("");
  const headingId = useId();

  const moveStat = (index: number, by: -1 | 1) => {
    const field = fields[index];
    const target = index + by;
    if (!field || target < 0 || target >= fields.length) return;
    move(index, target);
    setAnnouncement(`Figure moved to position ${target + 1} of ${fields.length}.`);
    window.requestAnimationFrame(() => {
      const pressed = document.getElementById(`${idBase}-${target}-${by === -1 ? "up" : "down"}`) as HTMLButtonElement | null;
      const partner = document.getElementById(`${idBase}-${target}-${by === -1 ? "down" : "up"}`) as HTMLButtonElement | null;
      (pressed && !pressed.disabled ? pressed : partner)?.focus();
    });
  };

  return (
    <div className="grid min-w-0 gap-3" role="group" aria-labelledby={headingId}>
      <div>
        <p id={headingId} className="text-sm font-medium text-espresso">
          Figures
        </p>
        <p className="text-sm text-muted">Up to four short figures beside the text, such as “2,400+” and “Celebrations served”. Only use numbers you can stand behind.</p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {fields.length > 0 ? (
        <ol className="grid min-w-0 gap-3">
          {fields.map((field, index) => (
            <li key={field.id} className="grid min-w-0 gap-3 rounded-control border border-line p-3">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-cocoa">Figure {index + 1}</span>
                <span className="inline-flex items-center gap-1">
                  <OrderButtons idBase={`${idBase}-${index}`} index={index} count={fields.length} onMove={(by) => moveStat(index, by)} label={`figure ${index + 1}`} />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove figure ${index + 1}`}
                    className="text-danger"
                    onClick={() => {
                      remove(index);
                      setAnnouncement(`Figure ${index + 1} removed.`);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </span>
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <ContentText form={form} name={`sections.${sectionIndex}.stats.${index}.value`} label="Figure" max={20} />
                <ContentText form={form} name={`sections.${sectionIndex}.stats.${index}.label`} label="What it counts" max={60} />
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {fields.length < 4 ? (
        <Button
          variant="ghost"
          className="justify-self-start"
          onClick={() => {
            append({ value: "", label: "" });
            setAnnouncement(`Figure ${fields.length + 1} added.`);
          }}
        >
          <Plus aria-hidden="true" />
          Add a figure
        </Button>
      ) : (
        <p className="text-sm text-muted">Four figures is the most a section shows.</p>
      )}
    </div>
  );
}
