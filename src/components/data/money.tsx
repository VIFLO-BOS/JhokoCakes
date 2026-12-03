import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface MoneyProps {
  /** Amount in kobo. */
  amount: number;
  className?: string;
  /** Show ".00" on whole-naira amounts, for columns of figures that should line up. */
  showZeroKobo?: boolean;
}

/** Every price on the site: "₦25,000", never broken across lines. */
export function Money({ amount, className, showZeroKobo }: MoneyProps) {
  // price-figures stays outside cn(): tailwind-merge reads it as a text colour and would drop it when className sets one.
  return <span className={`price-figures ${cn("whitespace-nowrap", className)}`}>{formatMoney(amount, { showZeroKobo })}</span>;
}
