"use client";

import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { formatInstant } from "@/lib/dates";
import type { ActionResult } from "@/lib/result";
import type { ContentKey } from "@/modules/content/types";
import { discardContentDraftAction, publishContentAction, saveContentDraftAction } from "@/modules/content/admin-actions";
import { applyActionErrors, FormRootError } from "@/components/forms/form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useUnsavedChangesGuard } from "@/components/admin/catalog/shared";

/** The content keys staff edit on this screen: all of them. */
export type EditableKey = ContentKey;

export interface ContentStatus {
  /** A saved draft exists that visitors do not see yet. */
  hasDraft: boolean;
  /** When the live version was last published; null while the site still shows the built-in wording. */
  publishedAt: Date | null;
  /** When the draft or the live version was last saved. */
  updatedAt: Date | null;
}

export interface ContentFormProps<T extends FieldValues, O> {
  contentKey: EditableKey;
  form: UseFormReturn<T, unknown, O>;
  status: ContentStatus;
  /** The live values: the editor returns to them when a draft is discarded. */
  live: T;
  /** Where the content appears, for the link shown after publishing. Null when the site does not show it yet. */
  where: { href: string; label: string } | null;
  /** Shown after a successful publish, e.g. "The homepage now shows these changes." */
  publishedMessage: string;
  /** Lets Publish run with nothing changed, e.g. to confirm that a starter policy has been reviewed as it stands. */
  publishUnchanged?: boolean;
  children: ReactNode;
}

type Busy = null | "draft" | "publish" | "discard";

const OFFLINE = "We could not reach the server. Check your connection and try again.";

async function attempt<R>(call: () => Promise<ActionResult<R>>): Promise<ActionResult<R> | null> {
  try {
    return await call();
  } catch {
    toast.error(OFFLINE);
    return null;
  }
}

/**
 * The frame around every content editor: draft and live status, and the Save draft / Publish /
 * Discard controls. Visitors only ever see the published value; a draft is staff-only.
 */
export function ContentForm<T extends FieldValues, O>({ contentKey, form, status, live, where, publishedMessage, publishUnchanged = false, children }: ContentFormProps<T, O>) {
  const router = useRouter();
  const [busy, setBusy] = useState<Busy>(null);
  const [justPublished, setJustPublished] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dirty = form.formState.isDirty;
  useUnsavedChangesGuard(dirty);
  // Keys such as "policy:terms" hold a colon, which an id selector would read as a pseudo-class.
  const formId = `content-form-${contentKey.replace(/:/g, "-")}`;

  const focusFirstProblem = () => {
    // Collapsed sections open when they hold an error; give them a moment to render first.
    window.setTimeout(() => {
      const invalid = document.querySelector<HTMLElement>(`#${formId} [aria-invalid="true"]`);
      invalid?.focus();
    }, 60);
  };

  const onInvalid = () => {
    toast.error("Please check the highlighted fields.");
    focusFirstProblem();
  };

  const fail = (result: Extract<ActionResult<unknown>, { ok: false }>) => {
    if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
      applyActionErrors(form, result);
      focusFirstProblem();
    }
    toast.error(result.message);
  };

  const saveDraft = form.handleSubmit(async (values) => {
    setBusy("draft");
    setJustPublished(false);
    const result = await attempt(() => saveContentDraftAction({ key: contentKey, value: values }));
    setBusy(null);
    if (!result) return;
    if (!result.ok) return fail(result);
    form.reset(values as unknown as T);
    toast.success("Draft saved. Visitors still see the live version.");
    router.refresh();
  }, onInvalid);

  const publish = form.handleSubmit(async (values) => {
    setBusy("publish");
    setJustPublished(false);
    const result = await attempt(() => publishContentAction({ key: contentKey, value: values }));
    setBusy(null);
    if (!result) return;
    if (!result.ok) return fail(result);
    form.reset(values as unknown as T);
    setJustPublished(true);
    toast.success("Published");
    router.refresh();
  }, onInvalid);

  const discard = async () => {
    if (status.hasDraft) {
      setBusy("discard");
      const result = await attempt(() => discardContentDraftAction({ key: contentKey }));
      setBusy(null);
      if (!result) return;
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
    }
    form.reset(live);
    setConfirmDiscard(false);
    setJustPublished(false);
    toast.success(status.hasDraft ? "Draft discarded. The editor now shows the live version." : "Changes undone");
    router.refresh();
  };

  const working = busy !== null;
  const canPublish = dirty || status.hasDraft || publishUnchanged;
  const canDiscard = dirty || status.hasDraft;
  const discardLabel = status.hasDraft ? "Discard draft" : "Undo changes";

  return (
    <div className="grid min-w-0 gap-5">
      <div className="flex min-w-0 flex-col gap-2 rounded-panel border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {status.publishedAt ? (
              <Badge tone="success" size="sm">
                Live
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                Built-in wording
              </Badge>
            )}
            {status.hasDraft ? (
              <Badge tone="warning" size="sm">
                Draft not published
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-cocoa">
            {status.publishedAt ? `Live version published ${formatInstant(status.publishedAt)}.` : "Never published from the dashboard: the site shows the built-in wording below."}
            {status.hasDraft && status.updatedAt ? ` Draft saved ${formatInstant(status.updatedAt)}; the editor shows the draft.` : ""}
          </p>
        </div>
        {where ? (
          <Button variant="ghost" size="sm" asChild className="self-start sm:self-center">
            <a href={where.href} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              View on site
            </a>
          </Button>
        ) : null}
      </div>

      {justPublished ? (
        <Alert
          tone="success"
          role="status"
          title="Published"
          action={
            where ? (
              <Button variant="secondary" size="sm" asChild>
                <a href={where.href} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden="true" />
                  {where.label}
                </a>
              </Button>
            ) : undefined
          }
        >
          {publishedMessage}
        </Alert>
      ) : null}

      <form id={formId} onSubmit={saveDraft} noValidate className="grid min-w-0 gap-5">
        <fieldset disabled={working} className="m-0 grid min-w-0 gap-5 border-0 p-0">
          {children}
        </fieldset>
        <FormRootError form={form} />

        {/* Buttons on the left from 768px: confirmation toasts appear bottom-right and would cover them. */}
        <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex min-w-0 flex-col gap-3 rounded-panel border border-line bg-white p-3 shadow-overlay md:flex-row-reverse md:items-center md:justify-between md:px-4">
          <p role="status" className={dirty ? "text-sm font-medium text-warning" : "text-sm text-muted"}>
            {dirty ? "Unsaved changes" : status.hasDraft ? "Draft saved, not live yet" : "Up to date with the live site"}
          </p>
          <div className="flex min-w-0 flex-col gap-2 xs:flex-row xs:flex-wrap xs:items-center">
            {canDiscard ? (
              <Button variant="ghost" disabled={working} onClick={() => setConfirmDiscard(true)}>
                {discardLabel}
              </Button>
            ) : null}
            <Button type="submit" variant="secondary" loading={busy === "draft"} disabled={working || !dirty}>
              Save draft
            </Button>
            <Button loading={busy === "publish"} disabled={working || !canPublish} onClick={() => void publish()}>
              Publish
            </Button>
          </div>
        </div>
      </form>

      <Dialog open={confirmDiscard} onOpenChange={(open) => (busy === "discard" ? undefined : setConfirmDiscard(open))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{status.hasDraft ? "Discard the draft?" : "Undo your changes?"}</DialogTitle>
            <DialogDescription>
              {status.hasDraft
                ? "The saved draft and any unsaved changes are thrown away, and the editor goes back to what visitors see now. This cannot be undone."
                : "The changes you have not saved are thrown away, and the editor goes back to what visitors see now."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" disabled={busy === "discard"} onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
            <Button variant="destructive" loading={busy === "discard"} onClick={() => void discard()} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              {discardLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
