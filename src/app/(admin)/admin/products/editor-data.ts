import "server-only";
import { listCategories, listOptionTemplates, listProductOptions } from "@/modules/catalog";
import { listDeliveryZones } from "@/modules/scheduling";
import type { CategoryOption, ProductOption, TemplateOption, ZoneOption } from "@/components/admin/catalog/product-form";

/** The lists the product editor offers: categories, delivery zones, other products and option templates. */
export async function loadEditorData(): Promise<{ categories: CategoryOption[]; zones: ZoneOption[]; products: ProductOption[]; templates: TemplateOption[] }> {
  const [categories, zones, products, templates] = await Promise.all([listCategories(), listDeliveryZones(), listProductOptions(), listOptionTemplates()]);
  return {
    categories: categories.map((category) => ({ id: category.id, name: category.isActive ? category.name : `${category.name} (hidden)`, defaultProductType: category.defaultProductType })),
    zones: zones.map((zone) => ({ id: zone.id, name: zone.name, isActive: zone.isActive })),
    products,
    templates: templates.map((template) => ({ id: template.id, name: template.name, group: template.group })),
  };
}
