"use client";

import { Archive, Copy, ExternalLink, EyeOff, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { FieldErrors } from "react-hook-form";
import { formatInstant } from "@/lib/dates";
import type { ActionFail } from "@/lib/result";
import { productInputSchema, type ProductInput, type ProductStatus } from "@/modules/catalog/types";
import { createProductAction, deleteProductAction, duplicateProductAction, setProductStatusAction, updateProductAction } from "@/modules/catalog/admin-actions";
import { applyActionErrors, useZodForm } from "@/components/forms/form";
import { StatusBadge } from "@/components/data/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toaster";
import { ConfirmAction, useUnsavedChangesGuard } from "@/components/admin/catalog/shared";
import { OptionGroupEditor } from "@/components/admin/catalog/option-group-editor";
import { VariantEditor } from "@/components/admin/catalog/variant-editor";
import { AvailabilitySection, BasicsSection, DetailsSection, FulfilmentSection, MerchandisingSection, PhotosSection, SeoSection } from "@/components/admin/catalog/product-editor-sections";
import {
  EDITOR_TABS,
  blankProductValues,
  prepareForSave,
  tabsWithErrors,
  type CategoryOption,
  type EditorProduct,
  type EditorTab,
  type ProductFormValues,
  type ProductOption,
  type TemplateOption,
  type ZoneOption,
} from "@/components/admin/catalog/product-form";

export interface ProductEditorProps {
  /** Null when creating a product. */
  product: EditorProduct | null;
  categories: CategoryOption[];
  zones: ZoneOption[];
  products: ProductOption[];
  templates: TemplateOption[];
  /** False for staff who may look but not change (they see the form read-only). */
  canWrite: boolean;
}

type Saved = { id: string | null; slug: string; status: ProductStatus; version: number };
type Busy = null | "save" | "publish" | "status" | "duplicate";

const TAB_DESCRIPTIONS: Record<EditorTab, string> = {
  basics: "What the product is called and how it is described.",
  photos: "Clear, well-lit photos sell. Square crops are used on cards.",
  sizes: "The sizes, packs or bottles customers choose from, each with its price.",
  options: "Flavours, fillings, colours, messages and reference photos.",
  availability: "When and how much can be ordered.",
  fulfilment: "How it reaches the customer.",
  details: "Ingredients, allergens and care, shown on the product page.",
  merchandising: "Badges and the products suggested alongside it.",
  seo: "How the page appears in Google and when shared.",
};

export function ProductEditor({ product, categories, zones, products, templates, canWrite }: ProductEditorProps) {
  const router = useRouter();
  const isNew = product === null;
  const form = useZodForm(productInputSchema, { defaultValues: product?.values ?? blankProductValues(undefined) });
  const [tab, setTab] = useState<EditorTab>("basics");
  const [slugAuto, setSlugAuto] = useState(isNew);
  const [busy, setBusy] = useState<Busy>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState<Saved>({ id: product?.id ?? null, slug: product?.slug ?? "", status: product?.status ?? "draft", version: product?.version ?? 0 });

  // A refresh after someone else's change brings a newer version from the server: follow it.
  const [seenVersion, setSeenVersion] = useState(product?.version ?? 0);
  if (product && product.version !== seenVersion) {
    setSeenVersion(product.version);
    if (product.version > saved.version) setSaved({ id: product.id, slug: product.slug, status: product.status, version: product.version });
  }

  const dirty = form.formState.isDirty;
  const allowLeave = useUnsavedChangesGuard(dirty && canWrite);
  const errorTabs = tabsWithErrors(Object.keys(form.formState.errors).filter((key) => key !== "root"));
  const name = form.watch("name");

  const showErrors = (fields: string[]) => {
    const tabs = tabsWithErrors(fields);
    const first = tabs[0];
    if (!first) return;
    const target = tabs.includes(tab) ? tab : first;
    setTab(target);
    // Once the tab is showing, put focus on its first problem.
    window.setTimeout(() => {
      const panel = document.getElementById(`product-panel-${target}`);
      const invalid = panel?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalid) invalid.focus();
      else panel?.scrollIntoView({ block: "start" });
    }, 50);
  };

  const onInvalid = (errors: FieldErrors<ProductFormValues>) => {
    showErrors(Object.keys(errors));
    toast.error("Please check the highlighted fields.");
  };

  const handleFail = (failure: ActionFail) => {
    if (failure.code === "conflict") {
      setConflict(failure.message);
      return;
    }
    // The update action nests the product under `data`; field paths are relative to the form.
    const fieldErrors = Object.fromEntries(Object.entries(failure.fieldErrors ?? {}).map(([path, messages]) => [path.replace(/^data\./, ""), messages]));
    const paths = Object.keys(fieldErrors).filter((path) => path !== "_form");
    if (paths.length > 0) {
      applyActionErrors(form, { ...failure, fieldErrors });
      showErrors(paths.map((path) => path.split(".")[0] ?? path));
    }
    toast.error(failure.message);
  };

  /** Creates or updates the product. Returns what was stored, or null when it was refused. */
  const persist = async (values: ProductInput): Promise<{ saved: Saved; data: ProductInput } | null> => {
    const data = prepareForSave(values);
    setConflict(null);
    try {
      if (saved.id === null) {
        const result = await createProductAction(data);
        if (!result.ok) {
          handleFail(result);
          return null;
        }
        return { saved: { id: result.data.id, slug: result.data.slug, status: "draft", version: result.data.version }, data };
      }
      const result = await updateProductAction({ id: saved.id, expectedVersion: saved.version, data });
      if (!result.ok) {
        handleFail(result);
        return null;
      }
      return { saved: { id: result.data.id, slug: result.data.slug, status: result.data.status, version: result.data.version }, data };
    } catch {
      toast.error("We could not reach the server. Check your connection and try again.");
      return null;
    }
  };

  /** Marks the form clean at what was stored and moves a new product to its own address. */
  const settle = (next: Saved, data: ProductInput) => {
    form.reset({ ...data, slug: next.slug });
    setSlugAuto(false);
    setSaved(next);
    if (isNew && next.id) {
      allowLeave.current = true;
      router.replace(`/admin/products/${next.id}`);
    } else {
      router.refresh();
    }
  };

  const save = form.handleSubmit(async (values) => {
    setBusy("save");
    const outcome = await persist(values);
    setBusy(null);
    if (!outcome) return;
    toast.success(isNew ? "Draft saved. It is not in the shop until you publish it." : "Changes saved");
    settle(outcome.saved, outcome.data);
  }, onInvalid);

  const publish = form.handleSubmit(async (values) => {
    setBusy("publish");
    let current = saved;
    if (saved.id === null || form.formState.isDirty) {
      const outcome = await persist(values);
      if (!outcome) {
        setBusy(null);
        return;
      }
      form.reset({ ...outcome.data, slug: outcome.saved.slug });
      setSlugAuto(false);
      current = outcome.saved;
      setSaved(current);
    }
    const result = await setProductStatusAction({ id: current.id as string, status: "published" }).catch(() => null);
    setBusy(null);
    if (!result || !result.ok) {
      toast.error(result ? `Saved as a draft, but not published: ${result.message}` : "We could not reach the server. Check your connection and try again.");
      if (isNew && current.id) {
        allowLeave.current = true;
        router.replace(`/admin/products/${current.id}`);
      }
      return;
    }
    toast.success("Published. It is now in the shop.");
    settle({ ...current, status: result.data.status, version: result.data.version, slug: result.data.slug }, { ...(form.getValues() as ProductInput) });
  }, onInvalid);

  const changeStatus = async (status: ProductStatus, message: string) => {
    if (!saved.id) return;
    setBusy("status");
    const result = await setProductStatusAction({ id: saved.id, status }).catch(() => null);
    setBusy(null);
    if (!result || !result.ok) {
      toast.error(result?.message ?? "We could not reach the server. Check your connection and try again.");
      return;
    }
    setSaved((current) => ({ ...current, status: result.data.status, version: result.data.version }));
    toast.success(message);
    router.refresh();
  };

  const duplicate = async () => {
    if (!saved.id) return;
    setBusy("duplicate");
    const result = await duplicateProductAction({ id: saved.id }).catch(() => null);
    setBusy(null);
    if (!result || !result.ok) {
      toast.error(result?.message ?? "We could not reach the server. Check your connection and try again.");
      return;
    }
    toast.success(`Copied as "${result.data.name}". You are now editing the copy.`);
    router.push(`/admin/products/${result.data.id}`);
  };

  const reloadLatest = () => {
    allowLeave.current = true;
    window.location.reload();
  };

  const sections: Record<EditorTab, ReactNode> = {
    basics: <BasicsSection form={form} categories={categories} slugAuto={slugAuto} setSlugAuto={setSlugAuto} isNew={isNew} />,
    photos: <PhotosSection form={form} />,
    sizes: <VariantEditor form={form} />,
    options: <OptionGroupEditor form={form} templates={templates} />,
    availability: <AvailabilitySection form={form} />,
    fulfilment: <FulfilmentSection form={form} zones={zones} />,
    details: <DetailsSection form={form} />,
    merchandising: <MerchandisingSection form={form} products={products} currentId={saved.id} />,
    seo: <SeoSection form={form} />,
  };

  const working = busy !== null;
  const published = saved.status === "published";

  return (
    <div className="grid min-w-0 gap-5">
      {product?.isSample ? (
        <Alert tone="info" title="Sample product">
          This came with the demo data. Replace its photos, wording and prices with your own, or delete it before launch.
        </Alert>
      ) : null}
      {!canWrite ? (
        <Alert tone="neutral" title="View only">
          You can look at products. Only managers and the owner can change them.
        </Alert>
      ) : null}
      {conflict ? (
        <Alert
          tone="warning"
          role="alert"
          title="Someone else saved this product"
          action={
            <Button size="sm" variant="secondary" onClick={reloadLatest}>
              Reload the latest version
            </Button>
          }
        >
          {conflict} Reloading discards the changes you have not saved; copy anything you want to keep first.
        </Alert>
      ) : null}

      <form onSubmit={save} noValidate className="grid min-w-0 gap-5">
        <Tabs value={tab} onValueChange={(value) => setTab(value as EditorTab)}>
          <TabsList aria-label="Product sections" className="hidden md:flex">
            {EDITOR_TABS.map((entry) => (
              <TabsTrigger key={entry.key} value={entry.key}>
                {entry.label}
                {errorTabs.includes(entry.key) ? (
                  <span className="size-2 rounded-full bg-danger" role="img" aria-label="has problems" />
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>

          <fieldset disabled={!canWrite} className="m-0 grid min-w-0 gap-4 border-0 p-0 md:block">
            {EDITOR_TABS.map((entry) => (
              <TabsContent key={entry.key} value={entry.key} forceMount id={`product-panel-${entry.key}`} className="mt-0 scroll-mt-20 md:mt-5 md:data-[state=inactive]:hidden">
                <Panel>
                  <PanelHeader title={entry.label} description={TAB_DESCRIPTIONS[entry.key]} />
                  {sections[entry.key]}
                </Panel>
              </TabsContent>
            ))}
          </fieldset>
        </Tabs>

        {canWrite ? (
          <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex min-w-0 flex-col gap-3 rounded-panel border border-line bg-white p-3 shadow-overlay sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <StatusBadge kind="product" status={saved.status} size="sm" />
              <span className={dirty ? "font-medium text-warning" : "text-muted"} role="status">
                {dirty ? "Unsaved changes" : isNew ? "Not saved yet" : product ? `Saved ${formatInstant(product.updatedAt)}` : "Saved"}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-2 2xs:flex-row 2xs:flex-wrap 2xs:items-center sm:justify-end">
              {published && !isNew ? (
                <Button variant="ghost" asChild>
                  <a href={`/product/${saved.slug}`} target="_blank" rel="noreferrer">
                    <ExternalLink aria-hidden="true" />
                    View on site
                  </a>
                </Button>
              ) : null}
              {!isNew ? <MoreActions status={saved.status} dirty={dirty} working={working} onStatus={changeStatus} onDuplicate={duplicate} onDelete={() => setConfirmDelete(true)} /> : null}
              {!published ? (
                <Button variant="secondary" loading={busy === "publish"} disabled={working} onClick={() => void publish()}>
                  {isNew || dirty ? "Save and publish" : "Publish"}
                </Button>
              ) : null}
              <Button type="submit" loading={busy === "save"} disabled={working || (!dirty && !isNew)}>
                {isNew ? "Save draft" : "Save changes"}
              </Button>
            </div>
          </div>
        ) : null}
      </form>

      {saved.id ? (
        <ConfirmAction
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete "${name || "this product"}"?`}
          description="The product is removed permanently. Past orders keep their own record of it. This cannot be undone."
          confirmLabel="Delete product"
          action={() => deleteProductAction({ id: saved.id as string })}
          success="Product deleted"
          refresh={false}
          onDone={() => {
            allowLeave.current = true;
            router.push("/admin/products");
          }}
        />
      ) : null}
    </div>
  );
}

function MoreActions({
  status,
  dirty,
  working,
  onStatus,
  onDuplicate,
  onDelete,
}: {
  status: ProductStatus;
  dirty: boolean;
  working: boolean;
  onStatus: (status: ProductStatus, message: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" disabled={working}>
          <MoreHorizontal aria-hidden="true" />
          More
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {status === "published" ? (
          <DropdownMenuItem onSelect={() => onStatus("draft", "Unpublished. It is no longer in the shop.")}>
            <EyeOff aria-hidden="true" />
            Unpublish
          </DropdownMenuItem>
        ) : null}
        {status === "archived" ? (
          <DropdownMenuItem onSelect={() => onStatus("draft", "Restored as a draft")}>
            <RotateCcw aria-hidden="true" />
            Restore as draft
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onStatus("archived", "Archived. It is hidden from the shop.")}>
            <Archive aria-hidden="true" />
            Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={dirty} onSelect={onDuplicate}>
          <Copy aria-hidden="true" />
          {dirty ? "Duplicate (save first)" : "Duplicate"}
        </DropdownMenuItem>
        {status !== "published" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem tone="danger" onSelect={onDelete}>
              <Trash2 aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
