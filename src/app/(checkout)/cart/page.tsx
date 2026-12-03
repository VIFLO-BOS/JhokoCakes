import type { Metadata } from "next";
import { getCartView } from "@/modules/cart";
import { CartScreen } from "@/components/checkout/cart-screen";

export const metadata: Metadata = { title: "Your cart", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const view = await getCartView();
  return (
    <div className="container-page py-8 sm:py-12">
      <CartScreen initial={view} />
    </div>
  );
}
