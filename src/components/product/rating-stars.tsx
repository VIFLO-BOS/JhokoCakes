import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Five stars filled to the nearest whole star, announced as "4.6 out of 5 stars".
 * The admin dashboard uses this too, so the colour is the name that is dark gold on a light page
 * and `gold-bright` inside the dark storefront.
 */
export function RatingStars({ rating, className, size = "md" }: { rating: number; className?: string; size?: "sm" | "md" }) {
  const filled = Math.round(rating);
  const label = `${Number.isInteger(rating) ? rating : rating.toFixed(1)} out of 5 stars`;
  return (
    <span role="img" aria-label={label} className={cn("inline-flex shrink-0 gap-0.5 text-champagne-ink", className)}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} aria-hidden className={cn(size === "sm" ? "size-3.5" : "size-4", index < filled ? "fill-current" : "opacity-30")} />
      ))}
    </span>
  );
}
