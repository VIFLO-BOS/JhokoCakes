"use client";

import { useEffect, useState } from "react";
import { get, useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { HOME_SECTION_LABELS, homeContentSchema, type HomeContent, type HomeSection, type HomeSectionKey } from "@/modules/content/types";
import { SwitchField } from "@/components/forms/field";
import { useZodForm } from "@/components/forms/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { ContentForm, type ContentStatus } from "@/components/admin/content/content-form";
import { ContentText, ImageField } from "@/components/admin/content/fields";
import { BEST_SELLERS_COPY, CUSTOM_CAKES_COPY, GALLERY_COPY, HERO_COPY, MENU_COPY, QUESTIONS_COPY, REVIEWS_COPY } from "@/components/home/front/copy";

type HomeValues = z.input<typeof homeContentSchema>;
type HomeForm = UseFormReturn<HomeValues, unknown, HomeContent>;

/** The parts of a stored section that the home page reads. Each section lists only the ones it uses. */
type SectionField = "eyebrow" | "heading" | "body" | "cta";

interface PageSection {
  key: HomeSectionKey;
  /** What visitors see in this section, and when the page leaves it out on its own. */
  shows: string;
  fields: SectionField[];
  /** The words the page falls back to when a field is empty. */
  builtIn: { eyebrow?: string; heading: string; body: string; cta?: { label: string; href: string } };
  headingHint?: string;
  /** What the stored button is on the page, and where it sits. */
  cta?: { noun: "Button" | "Link"; where: string };
}

/**
 * The six sections of the home page whose words are stored, in the order the page shows them, each
 * with exactly the fields `src/app/(site)/page.tsx` reads. The stored content also holds sections
 * from the earlier home page (cakes feature, small chops, drinks, story, catering) and fields the
 * page no longer reads (section photos, picked products, figures, the top photo): they have no
 * control here, and saving keeps them as they are.
 */
const PAGE_SECTIONS: PageSection[] = [
  {
    key: "bestsellers",
    shows: "Three products: the ones marked Best seller first (set on each product), then the most ordered. Left out while the shop has no products.",
    fields: ["eyebrow", "heading", "body"],
    builtIn: { eyebrow: BEST_SELLERS_COPY.tag, heading: BEST_SELLERS_COPY.title, body: BEST_SELLERS_COPY.lead },
  },
  {
    key: "categories",
    shows: "One card for each of the first three shop categories that have products, with a product photo, the category’s description and its lowest price (edit those under Categories and Products).",
    fields: ["eyebrow", "heading", "body"],
    builtIn: { eyebrow: MENU_COPY.tag, heading: MENU_COPY.title, body: MENU_COPY.lead },
  },
  {
    key: "custom",
    shows: "A panel that invites visitors to request a custom cake, beside three fixed steps: send your idea, get a quotation, accept and pay.",
    fields: ["heading", "body", "cta"],
    builtIn: { heading: `${CUSTOM_CAKES_COPY.title} ${CUSTOM_CAKES_COPY.titleDim}`, body: CUSTOM_CAKES_COPY.lead, cta: CUSTOM_CAKES_COPY.cta },
    headingHint: `Shown on two lines, the second one dimmer. The break comes after the first comma. Without a comma it comes after “${CUSTOM_CAKES_COPY.title}” when the heading starts that way, and otherwise near the middle.`,
    cta: { noun: "Button", where: "The gold button in the panel." },
  },
  {
    key: "gallery",
    shows: "The first five visible gallery photos (Gallery tab), or the first three when fewer than five are visible. Left out while there are none.",
    fields: ["eyebrow", "heading", "body", "cta"],
    builtIn: { eyebrow: GALLERY_COPY.tag, heading: GALLERY_COPY.title, body: GALLERY_COPY.lead, cta: GALLERY_COPY.cta },
    cta: { noun: "Button", where: "The gold button beside the heading." },
  },
  {
    key: "testimonials",
    shows: "The first three visible testimonials (Testimonials tab), beside the shop’s average rating from customer reviews. Left out while there are no testimonials.",
    fields: ["eyebrow", "heading", "body"],
    builtIn: { eyebrow: REVIEWS_COPY.tag, heading: REVIEWS_COPY.title, body: REVIEWS_COPY.lead },
  },
  {
    key: "faq",
    shows: "Up to six questions marked “Also on the homepage” (FAQs tab). Left out while there are none.",
    fields: ["eyebrow", "heading", "body", "cta"],
    builtIn: { eyebrow: QUESTIONS_COPY.tag, heading: QUESTIONS_COPY.title, body: QUESTIONS_COPY.lead, cta: QUESTIONS_COPY.allQuestions },
    cta: { noun: "Link", where: `The first of the two text links under the text. The second, “${QUESTIONS_COPY.contact.label}”, is fixed.` },
  },
];

/** Stored sections this screen edits: the six on the home page, and the newsletter words the footer reads. */
const EDITED_KEYS: HomeSectionKey[] = [...PAGE_SECTIONS.map((section) => section.key), "newsletter"];

const blankSection = (key: HomeSectionKey): HomeSection => ({ key, enabled: true, eyebrow: "", heading: "", body: "", ctaLabel: "", ctaHref: "", image: null, productIds: [], stats: [] });

/**
 * Stored content that lacks one of the edited sections gets an empty, switched-on one, so every
 * control has a place to write. The site treats an empty section exactly as it treats a missing
 * one (built-in wording, shown), so this changes nothing visitors see.
 */
function withEditedSections(value: HomeContent): HomeContent {
  const missing = EDITED_KEYS.filter((key) => !value.sections.some((section) => section.key === key));
  return missing.length === 0 ? value : { ...value, sections: [...value.sections, ...missing.map(blankSection)] };
}

export interface HomeEditorProps {
  published: HomeContent;
  draft: HomeContent | null;
  status: ContentStatus;
}

/** The staff-editable words of the homepage, the footer's newsletter sign-up and the photo on the sign-in pages. */
export function HomeEditor({ published, draft, status }: HomeEditorProps) {
  const live = withEditedSections(published);
  const form: HomeForm = useZodForm(homeContentSchema, { defaultValues: draft ? withEditedSections(draft) : live });
  // Sections keep their stored positions (the page ignores them), so each control looks its section up by key.
  const sections = useWatch({ control: form.control, name: "sections" });
  const indexOf = (key: HomeSectionKey) => (sections ?? []).findIndex((section) => section.key === key);

  return (
    <ContentForm contentKey="home" form={form} status={status} live={live} where={{ href: "/", label: "View the homepage" }} publishedMessage="The site now shows these changes.">
      <HeroPanel form={form} />
      <SectionsPanel form={form} indexOf={indexOf} />
      <NewsletterPanel form={form} index={indexOf("newsletter")} />
      <SignInPhotoPanel form={form} index={indexOf("custom")} />
    </ContentForm>
  );
}

const LINK_HINT = "A page on this site, such as /shop, or a full https:// address.";

function HeroPanel({ form }: { form: HomeForm }) {
  return (
    <Panel>
      <PanelHeader
        title="Top of the homepage"
        description="The first thing visitors see: a small badge, the headline, a short introduction and two buttons. The photos fanned out under them are product photos and change with the products. A field left empty shows the built-in wording."
      />
      <div className="grid min-w-0 gap-4">
        <ContentText form={form} name="hero.eyebrow" label="Badge above the headline" hint={`The small pill with a gold dot. Built in: “${HERO_COPY.badge}”.`} max={60} />
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <ContentText form={form} name="hero.heading" label="Headline, first line" hint="The large heading. Both lines together are also the page title in the browser tab and in search results. Empty shows the built-in headline." max={90} />
          <ContentText form={form} name="hero.headingAccent" label="Headline, second line" hint="Shown on its own line under the first, in the same colour. Leave empty for a one-line headline. Used only when the first line is filled in." max={60} />
        </div>
        <ContentText form={form} name="hero.body" label="Introduction" hint="The paragraph under the headline. It is also the page’s description for search engines." max={300} multiline />
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <ContentText form={form} name="hero.primaryCtaLabel" label="Main button text" hint={`The gold button. Keep it short. Empty shows “${HERO_COPY.primary.label}”.`} max={40} />
          <ContentText form={form} name="hero.primaryCtaHref" label="Main button link" hint={`${LINK_HINT} Anything else goes to ${HERO_COPY.primary.href}.`} max={200} link />
          <ContentText form={form} name="hero.secondaryCtaLabel" label="Second button text" hint={`The outlined button beside it. Empty shows “${HERO_COPY.secondary.label}”.`} max={40} />
          <ContentText form={form} name="hero.secondaryCtaHref" label="Second button link" hint={`${LINK_HINT} Anything else goes to ${HERO_COPY.secondary.href}.`} max={200} link />
        </div>
      </div>
    </Panel>
  );
}

function SectionsPanel({ form, indexOf }: { form: HomeForm; indexOf: (key: HomeSectionKey) => number }) {
  const [expanded, setExpanded] = useState<Set<HomeSectionKey>>(() => new Set());

  const toggle = (key: HomeSectionKey) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const expand = (key: HomeSectionKey) => setExpanded((current) => (current.has(key) ? current : new Set(current).add(key)));

  return (
    <Panel>
      <PanelHeader
        title="Homepage sections"
        description="The six sections of the homepage whose words you can change, listed in the order the page shows them. The order is fixed. Between them the page has sections with built-in words: the shop in numbers, more from the menu, how it works, prices, occasions and the closing card. Turn a section off to take it off the homepage without losing its words. A field left empty shows the built-in wording."
      />
      <ol aria-label="Homepage sections you can edit, in the order the page shows them" className="grid min-w-0 gap-3">
        {PAGE_SECTIONS.map((section) => {
          const index = indexOf(section.key);
          return index === -1 ? null : (
            <SectionCard key={section.key} form={form} index={index} section={section} open={expanded.has(section.key)} onToggle={() => toggle(section.key)} onExpand={() => expand(section.key)} />
          );
        })}
      </ol>
    </Panel>
  );
}

interface SectionCardProps {
  form: HomeForm;
  /** Where the section sits in the stored list. */
  index: number;
  section: PageSection;
  open: boolean;
  onToggle: () => void;
  /** Opens the section (when it holds an error, so the problem can be seen). */
  onExpand: () => void;
}

function SectionCard({ form, index, section, open, onToggle, onExpand }: SectionCardProps) {
  const label = HOME_SECTION_LABELS[section.key];
  const base = `sections.${index}` as const;
  const enabled = useWatch({ control: form.control, name: `${base}.enabled` });
  const heading = useWatch({ control: form.control, name: `${base}.heading` });
  const hasErrors = Boolean(get(form.formState.errors, base));
  // A section with a problem opens so the problem can be seen; staff can close it again.
  useEffect(() => {
    if (hasErrors) onExpand();
    // Runs only when the error appears, not on every render.
  }, [hasErrors]);
  const bodyId = `home-section-${section.key}-fields`;
  const { builtIn } = section;
  const noun = section.cta?.noun ?? "Button";

  const renderField = (name: SectionField) => {
    switch (name) {
      case "eyebrow":
        return <ContentText key={name} form={form} name={`${base}.eyebrow`} label="Small label above the heading" hint={`The pill with a gold dot on each side. Built in: “${builtIn.eyebrow ?? ""}”.`} max={60} />;
      case "heading":
        return <ContentText key={name} form={form} name={`${base}.heading`} label="Heading" hint={section.headingHint} max={140} />;
      case "body":
        return <ContentText key={name} form={form} name={`${base}.body`} label="Text with the heading" hint="One or two short sentences." max={700} multiline rows={3} />;
      case "cta":
        return (
          <div key={name} className="grid min-w-0 gap-4 lg:grid-cols-2">
            <ContentText form={form} name={`${base}.ctaLabel`} label={`${noun} text`} hint={`${section.cta?.where ?? ""} Keep it short.`.trim()} max={40} />
            <ContentText
              form={form}
              name={`${base}.ctaHref`}
              label={`${noun} address`}
              hint={`${LINK_HINT} Without both a text and an address like that, the ${noun.toLowerCase()} says “${builtIn.cta?.label ?? ""}” and goes to ${builtIn.cta?.href ?? ""}.`}
              max={200}
              link
            />
          </div>
        );
    }
  };

  return (
    <li className="@container min-w-0 rounded-panel border border-line bg-white">
      <div className="flex min-w-0 flex-col gap-3 p-4 @xl:flex-row @xl:items-center">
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
          <p className="mt-0.5 line-clamp-2 text-sm break-anywhere text-cocoa">{heading || `${builtIn.heading} (built in)`}</p>
        </div>
        <Button variant="secondary" size="sm" aria-expanded={open} aria-controls={bodyId} aria-label={`${open ? "Close" : "Edit"} section: ${label}`} onClick={onToggle} className="self-start @xl:self-center">
          {open ? "Close" : "Edit"}
        </Button>
      </div>

      {open ? (
        <div id={bodyId} className="grid min-w-0 gap-4 border-t border-line p-4">
          <SwitchField form={form} name={`${base}.enabled`} label="Show this section on the homepage" hint={section.shows} />
          {section.fields.map(renderField)}
        </div>
      ) : null}
    </li>
  );
}

/** The footer of every storefront page reads the stored "newsletter" section: its switch, heading and text. */
function NewsletterPanel({ form, index }: { form: HomeForm; index: number }) {
  if (index === -1) return null;
  const base = `sections.${index}` as const;
  return (
    <Panel>
      <PanelHeader title="Newsletter sign-up" description="The email sign-up in the footer of every storefront page. It is not a section of the homepage." />
      <div className="grid min-w-0 gap-4">
        <SwitchField form={form} name={`${base}.enabled`} label="Show the newsletter sign-up in the footer" hint="Turned off, the footer has no sign-up field. People who already subscribed stay on the list." />
        <ContentText form={form} name={`${base}.heading`} label="Heading" hint="The line above the email field. Empty shows “News from the bakery”." max={140} />
        <ContentText form={form} name={`${base}.body`} label="Text under the heading" hint="One short sentence. Empty shows no text." max={700} multiline rows={2} />
      </div>
    </Panel>
  );
}

/** The sign-in pages show the photo stored on the custom cakes section, which the home page itself no longer uses. */
function SignInPhotoPanel({ form, index }: { form: HomeForm; index: number }) {
  if (index === -1) return null;
  return (
    <Panel>
      <PanelHeader title="Sign-in and registration pages" description="The sign-in, registration and password pages show one photo beside the form on screens 1024px wide and up. Smaller screens do not show it." />
      <ImageField form={form} name={`sections.${index}.image`} purpose="content" label="Photo beside the form" hint="A tall photo works best: it fills the half of the screen beside the form. With no photo, that half is a plain panel." />
    </Panel>
  );
}
