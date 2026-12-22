import type { Metadata } from "next";
import { getCartView } from "@/modules/cart";
import { CartScreen } from "@/components/checkout/cart-screen";
import { FLOW_PAGE } from "@/components/checkout/styles";

export const metadata: Metadata = { title: "Your cart", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const view = await getCartView();
  return (
    <div className={FLOW_PAGE}>
      <CartScreen initial={view} />
    </div>
  );
}
