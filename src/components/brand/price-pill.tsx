import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** The price in a soft pill, from the product card reference. Shows "From ₦…" when variants differ. */
export function PricePill({ minPrice, maxPrice, className, size = "md" }: { minPrice: number; maxPrice?: number; className?: string; size?: "md" | "lg" }) {
  const ranged = maxPrice !== undefined && maxPrice > minPrice;
  return (
    <span className={cn("inline-flex max-w-full items-baseline gap-1.5 rounded-full bg-blush text-espresso", size === "lg" ? "px-5 py-2.5" : "px-4 py-2", className)}>
      {ranged ? <span className="text-xs font-medium text-cocoa">From</span> : null}
      <span className={cn("price-figures whitespace-nowrap", size === "lg" ? "text-xl" : "text-[1.0625rem]")}>{formatMoney(minPrice)}</span>
    </span>
  );
}
