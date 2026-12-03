import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { PageHeader } from "@/components/data/page-header";
import { ProductEditor } from "@/components/admin/catalog/product-editor";
import { loadEditorData } from "../editor-data";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireStaff("catalog:write");
  const data = await loadEditorData();
  return (
    <>
      <PageHeader title="New product" description="It is saved as a draft. Publish it when the photos, sizes and prices are ready." backHref="/admin/products" backLabel="All products" />
      <ProductEditor product={null} canWrite {...data} />
    </>
  );
}
