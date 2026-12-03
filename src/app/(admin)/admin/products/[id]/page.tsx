import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { getProductById } from "@/modules/catalog";
import { PageHeader } from "@/components/data/page-header";
import { ProductEditor } from "@/components/admin/catalog/product-editor";
import { productToValues } from "@/components/admin/catalog/product-form";
import { loadEditorData } from "../editor-data";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const product = /^[a-f0-9]{24}$/i.test(id) ? await getProductById(id) : null;
  return { title: product ? product.name : "Product" };
}

export default async function EditProductPage({ params }: { params: Params }) {
  const user = await requireStaff("catalog:read");
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const [product, data] = await Promise.all([getProductById(id), loadEditorData()]);
  if (!product) notFound();

  return (
    <>
      <PageHeader title={product.name} eyebrow={product.categoryName} backHref="/admin/products" backLabel="All products" />
      <ProductEditor
        key={product.id}
        product={{ id: product.id, slug: product.slug, status: product.status, version: product.version, isSample: product.isSample, updatedAt: product.updatedAt, values: productToValues(product) }}
        canWrite={can(user, "catalog:write")}
        {...data}
      />
    </>
  );
}
