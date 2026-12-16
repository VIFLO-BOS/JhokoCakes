import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { toQuery } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { adminListProducts, listCategories } from "@/modules/catalog";
import { PRODUCT_STATUSES, type ProductStatus } from "@/modules/catalog/types";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { buttonVariants } from "@/components/ui/button";
import { ProductList } from "@/components/admin/catalog/product-list";

export const metadata: Metadata = { title: "Products" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined): string | undefined => (typeof value === "string" ? value : undefined);

export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireStaff("catalog:read");
  const params = await searchParams;

  const query = (one(params.q) ?? "").trim().slice(0, 80);
  const statusParam = one(params.status);
  const status = PRODUCT_STATUSES.find((value) => value === statusParam) as ProductStatus | undefined;
  const categoryParam = one(params.category);
  const categoryId = categoryParam && /^[a-f0-9]{24}$/i.test(categoryParam) ? categoryParam : undefined;
  const stockParam = one(params.stock);
  const stock = stockParam === "low" || stockParam === "out" ? stockParam : undefined;
  const page = Math.max(1, Number.parseInt(one(params.page) ?? "1", 10) || 1);

  const [result, categories] = await Promise.all([adminListProducts({ query, status, categoryId, stock, page }), listCategories()]);
  const canWrite = can(user, "catalog:write");
  const canEditStock = can(user, "inventory:write");
  const filtered = Boolean(query || status || categoryId || stock);
  const makeHref = (target: number) => `/admin/products${toQuery({ q: query, status, category: categoryId, stock, page: target > 1 ? target : undefined })}`;

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything on the menu: cakes, small chops and drinks. Drafts stay hidden from the shop until you publish them."
        actions={
          canWrite ? (
            <Link href="/admin/products/new" className={buttonVariants()}>
              <Plus aria-hidden="true" />
              New product
            </Link>
          ) : null
        }
      />
      <ProductList
        rows={result.items}
        total={result.total}
        page={result.page}
        pageCount={result.pageCount}
        filtered={filtered}
        canWrite={canWrite}
        canEditStock={canEditStock}
        categories={categories.map((category) => ({ value: category.id, label: category.name }))}
      />
      <Pagination page={result.page} pageCount={result.pageCount} makeHref={makeHref} className="mt-6" />
    </>
  );
}
