import type { Metadata } from "next";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, type SearchParams } from "@/modules/analytics";
import { listCategories, listOptionTemplates } from "@/modules/catalog";
import { countCategoryProducts, countTemplateCopies } from "@/modules/catalog/staff-categories";
import { PageHeader } from "@/components/data/page-header";
import { Alert } from "@/components/ui/alert";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { CategoryList } from "@/components/admin/categories/category-list";
import { TemplateList } from "@/components/admin/categories/template-list";
import type { CategoryRow, TemplateRow } from "@/components/admin/categories/types";

export const metadata: Metadata = { title: "Categories" };

const TABS = ["categories", "templates"] as const;
type Tab = (typeof TABS)[number];

const DESCRIPTIONS: Record<Tab, string> = {
  categories: "How the menu is grouped in the shop. The order here is the order of the shop menus and the homepage's category tiles.",
  templates: "Reusable options, such as flavours or a message on the cake, that the product editor can copy onto a product.",
};

export default async function AdminCategoriesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("catalog:read", "/admin/categories");
  const params = await searchParams;
  const tab: Tab = readEnum(params, "tab", TABS) ?? "categories";
  const canWrite = can(user, "catalog:write");

  const tabs = TABS.map((value) => ({
    href: hrefWith("/admin/categories", { tab: value === "categories" ? undefined : value }),
    label: value === "categories" ? "Categories" : "Option templates",
    active: value === tab,
  }));

  return (
    <div className="min-w-0">
      <PageHeader title="Categories" description={DESCRIPTIONS[tab]} />
      <div className="grid min-w-0 gap-5">
        <LinkTabs label="Categories and option templates" tabs={tabs} />
        {canWrite ? null : <Alert tone="neutral">You can look but not change anything here. Managers and admins can edit categories and templates.</Alert>}
        {tab === "categories" ? <CategoriesTab canWrite={canWrite} /> : <TemplatesTab canWrite={canWrite} />}
      </div>
    </div>
  );
}

async function CategoriesTab({ canWrite }: { canWrite: boolean }) {
  const [categories, counts] = await Promise.all([listCategories(), countCategoryProducts()]);
  const rows: CategoryRow[] = categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    defaultProductType: category.defaultProductType,
    glyph: category.glyph,
    image: category.image,
    isActive: category.isActive,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
    counts: counts[category.id] ?? { draft: 0, published: 0, archived: 0, total: 0 },
  }));
  return <CategoryList categories={rows} canWrite={canWrite} />;
}

async function TemplatesTab({ canWrite }: { canWrite: boolean }) {
  const [templates, copies] = await Promise.all([listOptionTemplates(), countTemplateCopies()]);
  const rows: TemplateRow[] = templates.map((template) => ({ id: template.id, name: template.name, group: template.group, copies: copies[template.id] ?? 0, updatedAt: template.updatedAt }));
  return <TemplateList templates={rows} canWrite={canWrite} />;
}
