"use client";

import { useEffect, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { withoutStarterNote } from "@/modules/content/policy-template";
import { policyContentSchema, type PolicyContent } from "@/modules/content/types";
import { useZodForm } from "@/components/forms/form";
import { PolicyBody } from "@/components/content/policy";
import { Alert } from "@/components/ui/alert";
import { Panel, PanelHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContentForm, type ContentStatus } from "@/components/admin/content/content-form";
import { ContentText } from "@/components/admin/content/fields";

export type PolicyKey = "policy:privacy" | "policy:terms" | "policy:refunds" | "policy:delivery";

interface PolicyInfo {
  /** Where visitors read it. */
  where: { href: string; label: string };
  /** The heading the page uses when the title is empty. */
  fallback: string;
  /** The level the text's top headings take on the page (see `PolicyBody`). */
  top: "h2" | "h3";
  titleLabel: string;
  titleHint: string;
  /** Where the text sits on the page. */
  placement: string;
  /** What visitors see when the text is empty. */
  empty: string;
}

/** Each policy's place on the site, from the pages under `app/(site)`: /privacy, /terms (with refunds as its last section) and /delivery. */
const POLICIES: Record<PolicyKey, PolicyInfo> = {
  "policy:privacy": {
    where: { href: "/privacy", label: "View the privacy policy" },
    fallback: "Privacy policy",
    top: "h2",
    titleLabel: "Page heading",
    titleHint: "The large heading at the top of /privacy. Also the page’s name in the browser tab, search results and the breadcrumb trail. Empty means “Privacy policy”.",
    placement: "Everything on /privacy under the page heading.",
    empty: "With no text, /privacy tells visitors the policy is being written and invites them to contact you.",
  },
  "policy:terms": {
    where: { href: "/terms", label: "View the terms" },
    fallback: "Terms of service",
    top: "h2",
    titleLabel: "Page heading",
    titleHint: "The large heading at the top of /terms, the page checkout and registration link to. Also the page’s name in the browser tab, search results and the breadcrumb trail. Empty means “Terms of service”.",
    placement: "The main text of /terms. The refunds and cancellations policy (Refunds tab) follows it as the last section of the same page.",
    empty: "With no text, /terms shows only the refunds section; with neither, it tells visitors the terms are being written.",
  },
  "policy:refunds": {
    where: { href: "/terms#refunds", label: "View the refunds section" },
    fallback: "Refunds and cancellations",
    top: "h3",
    titleLabel: "Section heading",
    titleHint: "The heading of the last section of /terms, and the link to it at the top of that page. Empty means “Refunds and cancellations”.",
    placement: "The last section of /terms, under the section heading. Its own headings sit one level below that heading.",
    empty: "With no text, this section is left out of /terms.",
  },
  "policy:delivery": {
    where: { href: "/delivery", label: "View the delivery page" },
    fallback: "Delivery and pickup",
    top: "h2",
    titleLabel: "Page heading",
    titleHint: "The large heading at the top of /delivery. Also the page’s name in the browser tab, search results and the breadcrumb trail. Empty means “Delivery and pickup”.",
    placement:
      "On /delivery, under the cards about cut-off times and notice, and above the delivery zones, times, pickup locations and closures. Those come from Settings, so there is no need to list them here.",
    empty: "With no text, this part of /delivery is left out.",
  },
};

type PolicyForm = UseFormReturn<z.input<typeof policyContentSchema>, unknown, PolicyContent>;

/**
 * What the editor works on: the text without the old starter note, marked as the business's own
 * wording, so whatever staff publish from here clears the starter-template flag.
 */
function editable(value: PolicyContent): PolicyContent {
  return { ...value, body: withoutStarterNote(value.body), isDraftTemplate: false };
}

export interface PolicyEditorProps {
  contentKey: PolicyKey;
  published: PolicyContent;
  draft: PolicyContent | null;
  status: ContentStatus;
}

/** A policy's title and its restricted-Markdown text, with a preview rendered exactly as the public page renders it. */
export function PolicyEditor({ contentKey, published, draft, status }: PolicyEditorProps) {
  const live = editable(published);
  const form: PolicyForm = useZodForm(policyContentSchema, { defaultValues: draft ? editable(draft) : live });
  const info = POLICIES[contentKey];

  return (
    <ContentForm
      contentKey={contentKey}
      form={form}
      status={status}
      live={live}
      where={info.where}
      publishedMessage={`Published. Visitors now see this wording on ${info.where.href}.`}
      publishUnchanged={published.isDraftTemplate}
    >
      {published.isDraftTemplate ? (
        <Alert tone="warning" title="Starter wording, not reviewed yet">
          Visitors see the wording the site came with, not text the business has approved. Review it with the business owner (and a legal adviser where appropriate), change anything that does not match how you
          work, then publish. Publishing makes it your own wording and removes this notice; if it is already right, you can publish it unchanged.
        </Alert>
      ) : null}

      <Panel>
        <ContentText form={form} name="title" label={info.titleLabel} hint={info.titleHint} max={120} />
      </Panel>

      <Panel>
        <PanelHeader title="Text" description={info.placement} />
        <BodyField form={form} info={info} />
      </Panel>
    </ContentForm>
  );
}

function BodyField({ form, info }: { form: PolicyForm; info: PolicyInfo }) {
  const [view, setView] = useState<"write" | "preview">("write");
  const body = useWatch({ control: form.control, name: "body" }) ?? "";
  const title = useWatch({ control: form.control, name: "title" }) ?? "";
  const bodyError = form.formState.errors.body;

  // A problem with the text is shown on the Write tab, so go back to it.
  useEffect(() => {
    if (bodyError) setView("write");
  }, [bodyError]);

  return (
    <Tabs value={view} onValueChange={(value) => setView(value === "preview" ? "preview" : "write")}>
      <TabsList aria-label="Write or preview the text">
        <TabsTrigger value="write">Write</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>

      {/* Kept in the page while the preview shows, so the field stays registered and can be focused. */}
      <TabsContent value="write" forceMount className="grid min-w-0 gap-3 data-[state=inactive]:hidden">
        <ContentText form={form} name="body" label="Policy text" hint={info.empty} max={30000} multiline rows={16} inputClassName="min-h-64 max-h-[70vh]" />
        <FormattingHelp />
      </TabsContent>

      <TabsContent value="preview" className="rounded-control border border-line bg-ivory p-4 sm:p-6">
        <p className="text-eyebrow mb-4 text-muted">Preview</p>
        {withoutStarterNote(body).trim() ? (
          <>
            <p className={info.top === "h3" ? "text-h2 mb-6 break-anywhere text-espresso" : "text-h1 mb-6 break-anywhere text-espresso"}>{title.trim() || info.fallback}</p>
            <PolicyBody source={body} top={info.top} />
          </>
        ) : (
          <p className="text-sm text-cocoa">{info.empty}</p>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** The formatting `Markdown` understands, in plain words. */
function FormattingHelp() {
  return (
    <details className="min-w-0 rounded-control bg-ivory-deep px-3 text-sm text-cocoa">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-espresso">How to format the text</summary>
      <ul className="grid list-disc gap-1.5 pb-3 pl-5 marker:text-muted">
        <li>
          Start a line with <code className="break-anywhere">#</code> for a section heading, <code>##</code> or <code>###</code> for smaller ones. Headings are fitted under the page heading whichever level you start with.
        </li>
        <li>
          Start lines with <code>-</code> for a bulleted list, or <code>1.</code> for a numbered one.
        </li>
        <li>
          <code>**bold**</code> and <code>*italic*</code>.
        </li>
        <li>
          <code className="break-anywhere">[link text](/delivery)</code> for a link. Start the address with / for a page on this site, or with https://, mailto: or tel:.
        </li>
        <li>Leave a blank line between paragraphs. Anything else, such as tables, pictures or HTML, shows exactly as typed.</li>
      </ul>
    </details>
  );
}
