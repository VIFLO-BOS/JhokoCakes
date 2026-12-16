import type { Category, OptionGroup } from "@/modules/catalog/types";

/** What the categories page hands its client components. Browser-safe. */

export type CategoryRow = Pick<Category, "id" | "slug" | "name" | "description" | "defaultProductType" | "glyph" | "image" | "isActive" | "seoTitle" | "seoDescription"> & {
  counts: { draft: number; published: number; archived: number; total: number };
};

export type TemplateRow = { id: string; name: string; group: OptionGroup; copies: number; updatedAt: Date };

export const GLYPH_LABELS: Record<Category["glyph"], string> = {
  cake: "Cake",
  chops: "Small chops",
  drink: "Drink",
  gift: "Gift",
  sparkle: "Sparkle",
};
