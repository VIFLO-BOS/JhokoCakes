"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { aboutContentSchema, announcementSchema, footerContentSchema, type AboutContent, type Announcement, type FooterContent } from "@/modules/content/types";
import { SwitchField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ContentForm, type ContentStatus } from "@/components/admin/content/content-form";
import { ContentText, ImageField } from "@/components/admin/content/fields";
import { OrderButtons } from "@/components/admin/content/item-parts";

interface EditorProps<T> {
  published: T;
  draft: T | null;
  status: ContentStatus;
}

// ─────────────────────────────── About ───────────────────────────────

type AboutForm = UseFormReturn<z.input<typeof aboutContentSchema>, unknown, AboutContent>;

/** The About page (/about): heading, introduction, story, two photos and the values cards. */
export function AboutEditor({ published, draft, status }: EditorProps<AboutContent>) {
  const form: AboutForm = useZodForm(aboutContentSchema, { defaultValues: draft ?? published });

  return (
    <ContentForm contentKey="about" form={form} status={status} live={published} where={{ href: "/about", label: "View the About page" }} publishedMessage="The About page now shows these changes.">
      <Panel>
        <PanelHeader title="Top of the About page" description="The heading, introduction and main photo visitors see first." />
        <div className="grid min-w-0 gap-4">
          <ContentText
            form={form}
            name="eyebrow"
            label="Small line above the page heading"
            hint="Also the page’s name in the browser tab, search results and the breadcrumb trail. Empty means “About us”."
            max={60}
          />
          <ContentText form={form} name="heading" label="Page heading" hint="The large heading at the top of the page." max={140} />
          <ContentText form={form} name="intro" label="Introduction" hint="The paragraph under the heading. Also the page’s description in search results." max={600} multiline />
          <ImageField form={form} name="image" purpose="content" label="Main photo" hint="Beside the heading on large screens, under it on phones. Also used when the page is shared." />
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="About text" description="Shown under the heading “How we work”. Leave the text empty to hide this part of the page." />
        <div className="grid min-w-0 gap-4">
          <ContentText form={form} name="story" label="Story" hint="Plain text. Leave a blank line between paragraphs." max={5000} multiline rows={8} />
          <ImageField form={form} name="secondaryImage" purpose="content" label="Photo beside the story" hint="Shown only when the story has text. Portrait photos suit large screens." />
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Values" description="Numbered cards under the heading “What you get with every order”. Up to six; with none, that part of the page is hidden." />
        <ValuesEditor form={form} />
      </Panel>
    </ContentForm>
  );
}

function ValuesEditor({ form }: { form: AboutForm }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "values" });
  const [announcement, setAnnouncement] = useState("");
  const idBase = useId().replace(/:/g, "");

  const moveValue = (index: number, by: -1 | 1) => {
    const field = fields[index];
    const target = index + by;
    if (!field || target < 0 || target >= fields.length) return;
    move(index, target);
    setAnnouncement(`Value moved to position ${target + 1} of ${fields.length}.`);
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
      {fields.length === 0 ? <p className="text-sm text-cocoa">No values yet: the values part of the page is hidden.</p> : null}
      {fields.length > 0 ? (
        <ol aria-label="Values in display order" className="grid min-w-0 gap-3">
          {fields.map((field, index) => (
            <li key={field.id} className="grid min-w-0 gap-3 rounded-control border border-line p-3 sm:p-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-cocoa">Value {index + 1}</span>
                <span className="inline-flex items-center gap-1">
                  <OrderButtons idBase={`${idBase}-${index}`} index={index} count={fields.length} onMove={(by) => moveValue(index, by)} label={`value ${index + 1}`} />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove value ${index + 1}`}
                    className="text-danger"
                    onClick={() => {
                      remove(index);
                      setAnnouncement(`Value ${index + 1} removed.`);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </span>
              </div>
              <ContentText form={form} name={`values.${index}.title`} label="Title" hint="The card’s heading, for example “Made to order”." max={60} />
              <ContentText form={form} name={`values.${index}.body`} label="Text" hint="One or two sentences under the title." max={300} multiline />
            </li>
          ))}
        </ol>
      ) : null}
      {fields.length < 6 ? (
        <Button
          variant="ghost"
          className="justify-self-start"
          onClick={() => {
            append({ title: "", body: "" });
            setAnnouncement(`Value ${fields.length + 1} added.`);
          }}
        >
          <Plus aria-hidden="true" />
          Add a value
        </Button>
      ) : (
        <p className="text-sm text-muted">Six values is the most the page shows.</p>
      )}
    </div>
  );
}

// ─────────────────────────────── Announcement bar ───────────────────────────────

/** A one-line notice above the menu on every public page (`components/layout/announcement-bar.tsx`). */
export function AnnouncementEditor({ published, draft, status }: EditorProps<Announcement>) {
  const form = useZodForm(announcementSchema, { defaultValues: draft ?? published });
  const [enabled, text] = useWatch({ control: form.control, name: ["enabled", "text"] });
  const shown = Boolean(enabled) && (text ?? "").trim() !== "";

  return (
    <ContentForm
      contentKey="announcement"
      form={form}
      status={status}
      live={published}
      where={{ href: "/", label: "View the homepage" }}
      publishedMessage={
        shown ? "The announcement now shows at the top of every public page." : "Saved. The announcement bar is hidden from visitors because it is switched off or has no text."
      }
    >
      <Panel>
        <PanelHeader
          title="Announcement bar"
          description="A single line in a dark band above the menu, at the top of every public page (not on the cart, checkout, sign-in or account pages), for news such as holiday closing dates. It scrolls away with the page and visitors cannot close it."
        />
        <div className="grid min-w-0 gap-4">
          <SwitchField form={form} name="enabled" label="Show the announcement bar" hint="Turn it off to hide the bar without losing the text. The bar also stays hidden while the announcement is empty." />
          <ContentText form={form} name="text" label="Announcement" hint="One short line, for example “Orders for 24 December close on the 20th”." max={140} />
          <ContentText
            form={form}
            name="href"
            label="Link"
            hint="Optional. Makes the whole line a link: start with / for a page on this site, for example /shop or /delivery, or with https:// for another website."
            max={200}
            link
          />
        </div>
      </Panel>
    </ContentForm>
  );
}

// ─────────────────────────────── Footer ───────────────────────────────

/** The footer's description, shown on every public page. */
export function FooterEditor({ published, draft, status }: EditorProps<FooterContent>) {
  const form = useZodForm(footerContentSchema, { defaultValues: draft ?? published });

  return (
    <ContentForm contentKey="footer" form={form} status={status} live={published} where={{ href: "/", label: "View the footer" }} publishedMessage="The footer on every public page now shows the new description.">
      <Panel>
        <PanelHeader title="Footer" description="The dark band at the bottom of every public page." />
        <div className="grid min-w-0 gap-4">
          <ContentText form={form} name="blurb" label="Short description" hint="Under the logo, at the bottom of every page." max={300} multiline />
          <p className="text-sm text-muted">The address, phone, WhatsApp, email and social links in the footer come from the business settings, not from here.</p>
        </div>
      </Panel>
    </ContentForm>
  );
}
