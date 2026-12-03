import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/modules/catalog";

/**
 * Checks the category before anything streams, so an unknown or switched-off category answers
 * with a real 404 status (a check inside the page would run after the loading placeholder had
 * already been sent with a 200).
 */
export default async function ShopCategoryLayout({ children, params }: { children: React.ReactNode; params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!(await getCategoryBySlug(category))) notFound();
  return children;
}
